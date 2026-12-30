import { normalize } from './search';
import { simpleSplit, type SplitState } from './split';
import { guessCategory } from './statement';
import type { Category, Expense, Member } from './types';

/** Lo que la app propone para un gasto nuevo según su concepto. */
export interface Suggestion {
  categoryId: string | null;
  /** Quién suele pagarlo, si casi siempre es la misma persona. */
  paidBy: string | null;
  /** Reparto de la última vez (desde el punto de vista de quien apunta). */
  split: SplitState | null;
  /** 'history' = como otras veces; 'rules' = por el nombre del comercio. */
  from: 'history' | 'rules';
}

/**
 * Propone categoría, quién paga y reparto a partir de lo que ya habéis apuntado con un
 * concepto igual (o que empieza igual: "merc" → "Mercadona"). Si nunca se apuntó, prueba a
 * reconocer el comercio ("Repsol" → Transporte).
 */
export function suggestForNote(
  note: string,
  ctx: { expenses: Expense[]; categories: Pick<Category, 'id' | 'name' | 'archived'>[]; members: Member[]; me: string },
): Suggestion | null {
  const n = normalize(note);
  if (n.length < 3) return null;
  const active = new Set(ctx.categories.filter((c) => !c.archived).map((c) => c.id));
  const usable = ctx.expenses.filter((e) => e.note && active.has(e.category_id));

  let matches = usable.filter((e) => normalize(e.note!) === n);
  if (matches.length === 0) {
    // Lo escrito es el principio de un concepto conocido: se queda el más usado.
    const counts = new Map<string, Expense[]>();
    for (const e of usable) {
      const k = normalize(e.note!);
      if (k.startsWith(n)) counts.set(k, [...(counts.get(k) ?? []), e]);
    }
    matches = [...counts.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  }

  if (matches.length > 0) {
    const recent = [...matches].sort((a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at)).slice(0, 10);
    const memberIds = new Set(ctx.members.map((m) => m.user_id));
    const payers = recent.filter((e) => memberIds.has(e.paid_by));
    const payer = mostCommon(payers.map((e) => e.paid_by));
    return {
      categoryId: mostCommon(recent.map((e) => e.category_id))!.value,
      // Solo si casi siempre paga la misma persona (2 de cada 3 veces o más).
      paidBy: payers.length >= 2 && payer && payer.count * 3 >= payers.length * 2 ? payer.value : null,
      split: shareOf(recent[0], ctx.me),
      from: 'history',
    };
  }

  const guessed = guessCategory(note) ?? guessFromWords(n);
  const category = guessed && ctx.categories.find((c) => !c.archived && normalize(c.name) === normalize(guessed));
  return category ? { categoryId: category.id, paidBy: null, split: null, from: 'rules' } : null;
}

// Palabras que se escriben a mano (no salen en el banco) → categoría común.
const WORDS: { match: RegExp; category: string }[] = [
  { match: /\b(cena|cenar|almuerzo|desayuno|merienda|aperitivo|vermu|vermut|copas?|canas|tapas|pinchos|menu del dia|brunch|hamburguesa|pizza|comer fuera|comida fuera)\b/, category: 'Restaurantes' },
  { match: /\b(gasolina|gasoil|diesel|combustible|taxi|tren|autobus|bus|metro|vuelos?|avion|billetes? de|zona azul)\b/, category: 'Transporte' },
  { match: /\b(super|supermercado|compra semanal|fruteria|carniceria|pescaderia|panaderia)\b/, category: 'Supermercado' },
  { match: /\b(medico|medicinas?|medicamentos?|analisis|vacunas?|gafas|lentillas)\b/, category: 'Salud' },
  { match: /\b(luz|agua|gas|internet|fibra|telefono|hipoteca|comunidad|ibi|basuras?)\b/, category: 'Facturas' },
  { match: /\b(limpieza|muebles?|lavadora|nevera|frigorifico|sofa|colchon|reforma|fontanero|electricista|bombillas?|menaje|decoracion|cortinas?|sabanas|toallas|ferreteria|plantas?|mudanza)\b/, category: 'Casa' },
  { match: /\b(cine|concierto|entradas|partido|futbol|bolera|escape room|teatro)\b/, category: 'Ocio' },
];

/** Categoría por palabras sueltas de un concepto escrito a mano ("cena con Ana" → Restaurantes). */
export function guessFromWords(normalized: string): string | null {
  return WORDS.find((r) => r.match.test(normalized))?.category ?? null;
}

/**
 * Categoría que suelen llevar los gastos que comparten alguna palabra con este concepto
 * ("Pili" apuntado otras veces en Restaurantes → "Cena en Pili" también). Hace falta que
 * salga al menos 2 veces y 2 de cada 3 en la misma categoría.
 */
function categoryFromPastWords(n: string, usable: Expense[]): string | null {
  const words = new Set(n.split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 4));
  if (words.size === 0) return null;
  const hits = usable.filter((e) => normalize(e.note!).split(/[^a-z0-9ñ]+/).some((w) => words.has(w))).map((e) => e.category_id);
  const top = mostCommon(hits);
  return top && top.count >= 2 && top.count * 3 >= hits.length * 2 ? top.value : null;
}

/**
 * Al guardar un gasto nuevo que se ha quedado en la categoría que sale por defecto (nadie la ha
 * elegido): ¿hay algo que diga que de verdad es de esa? Si no, devuelve la que parece mejor
 * (o null si no se sabe) para avisar antes de guardar. Devuelve undefined si todo cuadra.
 */
export function checkDefaultCategory(
  note: string,
  categoryId: string,
  ctx: { expenses: Expense[]; categories: Pick<Category, 'id' | 'name' | 'archived'>[]; members: Member[]; me: string },
): { betterId: string | null } | undefined {
  const n = normalize(note);
  const active = ctx.categories.filter((c) => !c.archived);
  const byName = (name: string | null) => (name ? active.find((c) => normalize(c.name) === normalize(name))?.id ?? null : null);
  const usable = ctx.expenses.filter((e) => e.note && active.some((c) => c.id === e.category_id));
  const guesses = [
    n.length >= 3 ? suggestForNote(note, ctx)?.categoryId ?? null : null,
    byName(guessFromWords(n)),
    n ? categoryFromPastWords(n, usable) : null,
  ].filter((g): g is string => g != null);
  if (guesses.includes(categoryId)) return undefined;
  return { betterId: guesses[0] ?? null };
}

/** El valor que más se repite; si hay empate, el que sale antes (el más reciente). */
function mostCommon<T>(values: T[]): { value: T; count: number } | null {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: { value: T; count: number } | null = null;
  for (const v of values) {
    const count = counts.get(v)!;
    if (!best || count > best.count) best = { value: v, count };
  }
  return best;
}

/** A medias, todo mío o todo suyo, como la última vez (un reparto antiguo raro pasa a medias). */
function shareOf(e: Expense, me: string): SplitState {
  if (e.owed_cents == null || e.amount_cents <= 0) return { mode: 'equal', myShare: '50' };
  const mine = e.paid_by === me ? e.amount_cents - e.owed_cents : e.owed_cents;
  const percent = Math.round((mine * 100) / e.amount_cents);
  return simpleSplit({ mode: 'percent', myShare: String(percent) });
}
