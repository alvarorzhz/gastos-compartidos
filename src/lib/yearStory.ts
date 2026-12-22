import { balanceFor, roundBalance } from './balance';
import { monthlySummary, totals } from './budget';
import { formatMonth, monthOf, toIsoDate } from './dates';
import { formatEuros } from './money';
import { extrasSlides, placeSlide, weekdayAndBiggest, WEEKDAYS, type MonthStory, type StorySlide } from './monthStory';
import type { ShoppingItem } from './shopping';
import { breakdown } from './stats';
import type { HouseholdData } from './useHousehold';

/*
 * Resumen del año, contado como la historia del mes pero con todo el año común: cuánto,
 * mes a mes, la categoría y el sitio estrella, el gasto más gordo, cuántos meses cumplisteis
 * el presupuesto, quién puso el dinero, huchas, compra y viajes. Lo de Personal no entra.
 */

const monthWord = (month: string) => formatMonth(month).split(' ')[0].toLowerCase();

/** Los 12 meses del año ("2026" → "2026-01-01" … "2026-12-01"). */
/** Si el primer gasto de la app es después de este día, ese mes no cuenta como el más tranquilo. */
const FIRST_MONTH_GRACE_DAYS = 7;

export function monthsOfYear(year: string): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}-01`);
}

/** ¿Hay algo que contar de ese año? */
export function hasYearStory(data: HouseholdData, year: string): boolean {
  return data.expenses.some((e) => e.spent_on.startsWith(year + '-'));
}

/**
 * Qué año ofrecer en Inicio: desde el 15 de diciembre el que se acaba, y durante enero el que
 * acaba de terminar. El resto del año, ninguno (se puede ver desde Presupuesto).
 */
export function yearToOffer(todayIso: string): string | null {
  const [y, m, d] = todayIso.split('-').map(Number);
  if (m === 12 && d >= 15) return String(y);
  if (m === 1) return String(y - 1);
  return null;
}

export function yearStory(data: HouseholdData, me: string, year: string, items: ShoppingItem[] = [], todayIso = toIsoDate(new Date())): MonthStory {
  const partial = todayIso.slice(0, 4) === year;
  const inYear = (iso: string) => iso.startsWith(year + '-');
  const expenses = data.expenses.filter((e) => inYear(e.spent_on));
  const slides: StorySlide[] = [];
  if (expenses.length === 0) return { month: year, partial, slides };

  const spentCents = expenses.reduce((s, e) => s + e.amount_cents, 0);
  const spentDays = new Set(expenses.map((e) => e.spent_on));
  slides.push({ kind: 'intro', spentCents, count: expenses.length, activeDays: spentDays.size });

  // Total frente a los años anteriores (sin los años vacíos de antes de usar la app).
  const byYear = new Map<string, number>();
  for (const e of data.expenses) {
    const y = e.spent_on.slice(0, 4);
    if (y <= year) byYear.set(y, (byYear.get(y) ?? 0) + e.amount_cents);
  }
  const previousYear = String(Number(year) - 1);
  const history = [...byYear.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-4).map(([y, cents]) => ({ month: y, cents }));
  slides.push({ kind: 'total', spentCents, previousCents: byYear.get(previousYear) ?? 0, history });

  // Mes a mes: el más caro y el más tranquilo (de los que tuvieron gastos y ya terminaron).
  const currentMonth = monthOf(todayIso);
  const months = monthsOfYear(year)
    .filter((m) => !partial || m <= currentMonth)
    .map((month) => ({ month, cents: expenses.filter((e) => monthOf(e.spent_on) === month).reduce((s, e) => s + e.amount_cents, 0) }));
  const active = months.filter((m) => m.cents > 0);
  if (active.length >= 2) {
    const top = active.reduce((a, b) => (b.cents > a.cents ? b : a));
    // El mes en que empezasteis a usar la app, si fue ya avanzado, no es «tranquilo»: está a medias.
    const first = data.expenses.reduce<string | null>((min, e) => (min == null || e.spent_on < min ? e.spent_on : min), null);
    const startedLate = first != null && Number(first.slice(8, 10)) > FIRST_MONTH_GRACE_DAYS ? monthOf(first) : null;
    const finished = active.filter((m) => !(partial && m.month === currentMonth) && m.month !== top.month && m.month !== startedLate);
    const low = finished.length ? finished.reduce((a, b) => (b.cents < a.cents ? b : a)) : null;
    slides.push({ kind: 'months', months, top, low });
  }

  // Lo fijo (alquiler, facturas) sería siempre lo mismo: los datos curiosos salen de lo demás.
  const variable = expenses.filter((e) => !e.recurring_id);
  const byCategory = breakdown(variable, '', (e) => e.category_id);
  if (byCategory.length > 0) {
    const nameOf = (id: string) => data.categories.find((c) => c.id === id)?.name ?? 'Otros';
    const first = byCategory[0];
    slides.push({
      kind: 'category',
      name: nameOf(first.id),
      cents: first.cents,
      share: first.share,
      previousCents: data.expenses
        .filter((e) => !e.recurring_id && e.category_id === first.id && e.spent_on.startsWith(previousYear + '-'))
        .reduce((s, e) => s + e.amount_cents, 0),
      top: byCategory.slice(0, 4).map((c) => ({ name: nameOf(c.id), cents: c.cents, share: c.share })),
      withoutFixed: variable.length < expenses.length,
    });
  }

  const place = placeSlide(expenses);
  if (place) slides.push(place);
  slides.push(...weekdayAndBiggest(variable, data));

  // Presupuesto: cuántos meses terminados con presupuesto se quedaron dentro.
  let monthsWithBudget = 0;
  let monthsOk = 0;
  let leftoverCents = 0;
  for (const { month } of months) {
    if (partial && month === currentMonth) continue;
    const sum = totals(monthlySummary(month, data.categories, data.expenses, data.budgets));
    if (sum.budgetCents <= 0) continue;
    monthsWithBudget += 1;
    if (sum.budgetedSpentCents <= sum.budgetCents) monthsOk += 1;
    leftoverCents += sum.budgetCents - sum.budgetedSpentCents;
  }
  if (monthsWithBudget > 0) slides.push({ kind: 'budgetYear', monthsOk, monthsWithBudget, leftoverCents });

  if (data.members.length > 1) {
    slides.push({
      kind: 'payers',
      paidBy: breakdown(expenses, '', (e) => e.paid_by).map((s) => ({ userId: s.id, cents: s.cents, share: s.share })),
      balanceCents: roundBalance(balanceFor(me, data.expenses, data.settlements)),
    });
  }

  slides.push(...extrasSlides(data, expenses, items, inYear));
  slides.push({ kind: 'outro', spentCents, highlights: yearHighlights(slides) });
  return { month: year, partial, slides };
}

/** Lo que mejor resume el año, para la última pantalla. */
function yearHighlights(slides: StorySlide[]): string[] {
  const out: string[] = [];
  for (const s of slides) {
    if (s.kind === 'category') out.push(`Lo que más: ${s.name}`);
    if (s.kind === 'months') out.push(`El mes más caro: ${monthWord(s.top.month)}`);
    if (s.kind === 'place') out.push(`${s.visits} veces en ${s.name}`);
    if (s.kind === 'budgetYear') out.push(`${s.monthsOk} de ${s.monthsWithBudget} meses dentro del presupuesto`);
    if (s.kind === 'weekday') out.push(`Vuestro día: el ${WEEKDAYS[s.weekday]}`);
    if (s.kind === 'savings') out.push(`${formatEuros(s.contributedCents)} a las huchas`);
  }
  return out.slice(0, 5);
}

