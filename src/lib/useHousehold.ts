import { useCallback, useEffect, useRef, useState } from 'react';
import { today } from './dates';
import { flushQueued } from './expenseOutbox';
import { isOfflineError } from './offline';
import { notifyNewExpenses } from './push';
import { reportError } from './errorLog';
import { errorMessage, supabase } from './supabase';
import type { Budget, Category, Challenge, TripEvent, Expense, ExpenseReaction, Household, Invitation, Member, PersonalBudget, PersonalEntry, PersonalRecurring, RecurringExpense, SavingsContribution, SavingsGoal, Settlement, Wish, WishVote } from './types';

export interface HouseholdData {
  household: Household;
  members: Member[];
  invitation: Invitation | null;
  categories: Category[];
  expenses: Expense[];
  settlements: Settlement[];
  budgets: Budget[];
  recurring: RecurringExpense[];
  /** Solo los movimientos personales de quien usa la app. */
  personal: PersonalEntry[];
  personalRecurring: PersonalRecurring[];
  /** Límites del presupuesto personal. */
  personalBudgets: PersonalBudget[];
  goals: SavingsGoal[];
  contributions: SavingsContribution[];
  events: TripEvent[];
  /** Reacciones a los gastos. */
  reactions: ExpenseReaction[];
  /** Retos de pareja. */
  challenges: Challenge[];
  /** Deseos y caprichos con sus votos. */
  wishes: Wish[];
  wishVotes: WishVote[];
}

/** Cada parte de los datos del espacio (gastos, presupuestos…), que se puede volver a leer por separado. */
export type DataKey = keyof HouseholdData;

/** Cuándo se empezó a leer cada parte (hora del móvil), para no pisar lo nuevo con algo leído antes. */
export type FetchedAt = Partial<Record<DataKey, number>>;

export type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'no-household'; invitation: Invitation | null }
  /**
   * stale: la última actualización falló (sin conexión); se siguen mostrando los datos que había.
   * fromCopy: aún se enseña la copia del móvil de la última vez mientras llegan los datos al día.
   */
  | { status: 'ready'; data: HouseholdData; stale?: boolean; fromCopy?: boolean; fetchedAt?: FetchedAt };

/** Tabla de Supabase → parte de los datos que se vuelve a leer cuando cambia. */
export const TABLE_KEY: Record<string, DataKey> = {
  households: 'household',
  members: 'members',
  invitations: 'invitation',
  categories: 'categories',
  expenses: 'expenses',
  settlements: 'settlements',
  budgets: 'budgets',
  recurring_expenses: 'recurring',
  personal_entries: 'personal',
  personal_recurring: 'personalRecurring',
  personal_budgets: 'personalBudgets',
  savings_goals: 'goals',
  savings_contributions: 'contributions',
  events: 'events',
  expense_reactions: 'reactions',
  challenges: 'challenges',
  wishes: 'wishes',
  wish_votes: 'wishVotes',
};

const SHARED_TABLES = ['households', 'members', 'invitations', 'categories', 'expenses', 'settlements', 'budgets', 'recurring_expenses', 'savings_goals', 'savings_contributions', 'events', 'expense_reactions', 'challenges', 'wishes', 'wish_votes'];
const PERSONAL_TABLES = ['personal_entries', 'personal_recurring', 'personal_budgets'];

/** Filas por petición: Supabase no devuelve más de 1000 de una vez. */
const PAGE = 1000;

/**
 * Lee todas las filas de una consulta, de 1000 en 1000, para que no se pierdan las más
 * antiguas cuando haya muchas. La consulta debe tener un orden estable.
 */
export async function fetchAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<{ data: T[]; error: unknown }> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error) return { data: all, error };
    all.push(...(data ?? []));
    if (!data || data.length < PAGE) return { data: all, error: null };
  }
}

/*
 * Copia de los últimos datos en el móvil, para poder abrir la app sin conexión (se ven los
 * datos de la última vez y se pueden apuntar gastos, que se suben al volver la conexión).
 */
const SNAPSHOT_KEY = 'gastos.copiaDatos';

export function saveSnapshot(userId: string, data: HouseholdData) {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ userId, data }));
  } catch {
    // Sin espacio o sin almacenamiento: sin copia, la app necesitará conexión al abrirse.
  }
}

export function readSnapshot(userId: string): HouseholdData | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) ?? 'null') as { userId: string; data: HouseholdData } | null;
    if (saved?.userId !== userId || !saved.data?.household) return null;
    return { ...saved.data, events: saved.data.events ?? [], reactions: saved.data.reactions ?? [], challenges: saved.data.challenges ?? [], wishes: saved.data.wishes ?? [], wishVotes: saved.data.wishVotes ?? [] };
  } catch {
    return null;
  }
}

/** Al cerrar sesión no se deja en el móvil la copia de los datos. */
export function forgetSnapshot() {
  try {
    localStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    // Nada que borrar.
  }
}

type Fetched = { data: unknown; error: unknown };

/** La consulta de cada parte de los datos. */
function queries(h: string, userId: string): Record<DataKey, () => PromiseLike<Fetched>> {
  return {
    household: () => supabase.from('households').select('*').eq('id', h).single(),
    members: () => supabase.from('members').select('*').eq('household_id', h).order('joined_at'),
    invitation: () => supabase.from('invitations').select('*').eq('household_id', h).maybeSingle(),
    categories: () => supabase.from('categories').select('*').eq('household_id', h).order('name'),
    expenses: () => fetchAll<Expense>((a, b) => supabase.from('expenses').select('*').eq('household_id', h).order('spent_on', { ascending: false }).order('created_at', { ascending: false }).order('id').range(a, b)),
    settlements: () => fetchAll<Settlement>((a, b) => supabase.from('settlements').select('*').eq('household_id', h).order('paid_on', { ascending: false }).order('created_at', { ascending: false }).order('id').range(a, b)),
    budgets: () => fetchAll<Budget>((a, b) => supabase.from('budgets').select('*').eq('household_id', h).order('month').order('category_id').range(a, b)),
    recurring: () => supabase.from('recurring_expenses').select('*').eq('household_id', h).order('created_at'),
    personal: () => fetchAll<PersonalEntry>((a, b) => supabase.from('personal_entries').select('*').eq('user_id', userId).order('entry_on', { ascending: false }).order('created_at', { ascending: false }).order('id').range(a, b)),
    personalRecurring: () => supabase.from('personal_recurring').select('*').eq('user_id', userId).order('created_at'),
    goals: () => supabase.from('savings_goals').select('*').eq('household_id', h).order('created_at'),
    contributions: () => fetchAll<SavingsContribution>((a, b) => supabase.from('savings_contributions').select('*').eq('household_id', h).order('contributed_on', { ascending: false }).order('created_at', { ascending: false }).order('id').range(a, b)),
    events: () => supabase.from('events').select('*').eq('household_id', h).order('created_at', { ascending: false }),
    personalBudgets: () => supabase.from('personal_budgets').select('*').eq('user_id', userId).order('category'),
    reactions: () => fetchAll<ExpenseReaction>((a, b) => supabase.from('expense_reactions').select('*').eq('household_id', h).order('created_at').order('expense_id').order('user_id').range(a, b)),
    challenges: () => supabase.from('challenges').select('*').eq('household_id', h).order('created_at', { ascending: false }).limit(200),
    wishes: () => supabase.from('wishes').select('*').eq('household_id', h).order('created_at').limit(500),
    wishVotes: () => supabase.from('wish_votes').select('*').eq('household_id', h).limit(1000),
  };
}

const ALL_KEYS = Object.keys(queries('', '')) as DataKey[];

/**
 * Lee solo algunas partes de los datos del espacio. Si una falla, falla todo: es un fallo de
 * verdad y no se enseña vacía (se quedan los datos de antes y se avisa).
 */
export async function loadParts(householdId: string, userId: string, keys: DataKey[]): Promise<Partial<HouseholdData>> {
  const q = queries(householdId, userId);
  const results = await Promise.all(keys.map((k) => q[k]()));
  const out: Record<string, unknown> = {};
  results.forEach((r, i) => {
    if (r.error) throw r.error;
    const key = keys[i];
    out[key] = r.data ?? (key === 'invitation' || key === 'household' ? null : []);
  });
  return out as Partial<HouseholdData>;
}

/**
 * Junta lo recién leído con lo que había. Cada parte solo se cambia si se empezó a leer después
 * que la que hay (así una lectura lenta no pisa un cambio que ya había llegado).
 */
export function mergeParts(data: HouseholdData, fetchedAt: FetchedAt, part: Partial<HouseholdData>, startedAt: number): { data: HouseholdData; fetchedAt: FetchedAt } {
  const next = { ...data } as Record<DataKey, unknown>;
  const at = { ...fetchedAt };
  for (const key of Object.keys(part) as DataKey[]) {
    if ((at[key] ?? -Infinity) > startedAt) continue;
    next[key] = part[key];
    at[key] = startedAt;
  }
  return { data: next as unknown as HouseholdData, fetchedAt: at };
}

/*
 * Los gastos fijos que ya tocan se apuntan al cargar. Basta con una vez al día (además, Supabase
 * los apunta cada mañana); al guardar algo desde la app se hace siempre, por si era un fijo nuevo.
 */
const GENERATED_KEY = 'gastos.fijosApuntados';

export function generatedToday(userId: string, day: string): boolean {
  try {
    return localStorage.getItem(GENERATED_KEY) === `${userId}:${day}`;
  } catch {
    return false;
  }
}

function markGenerated(userId: string, day: string) {
  try {
    localStorage.setItem(GENERATED_KEY, `${userId}:${day}`);
  } catch {
    // Sin almacenamiento: se volverán a apuntar la próxima vez (no hace nada si ya están).
  }
}

/** Al volver a la app, si se cargó hace menos de esto no se vuelve a cargar (el tiempo real avisa de los cambios). */
export const RETURN_RELOAD_MS = 60_000;

export function shouldReloadOnReturn(lastLoadAt: number, now: number): boolean {
  return now - lastLoadAt >= RETURN_RELOAD_MS;
}

export interface LoadOptions {
  /** 'always' apunta los fijos que tocan; 'daily' solo si hoy aún no se ha hecho. */
  generate?: 'always' | 'daily';
}

export async function loadHousehold(userId: string, { generate = 'always' }: LoadOptions = {}): Promise<LoadState> {
  // Sin conexión no se espera a los reintentos: se enseña enseguida la copia del móvil.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('Failed to fetch');
  // Primero sube lo que se apuntó sin conexión, y avisa a la pareja.
  const sent = await flushQueued(userId).catch(() => [] as string[]);
  notifyNewExpenses(sent);
  const me = await supabase.from('members').select('*').eq('user_id', userId).maybeSingle();
  if (me.error) throw me.error;
  if (!me.data) {
    // Sin espacio todavía: ¿hay una invitación para mi email?
    const inv = await supabase.from('invitations').select('*').maybeSingle();
    if (inv.error) throw inv.error;
    return { status: 'no-household', invitation: inv.data };
  }
  const h = me.data.household_id as string;
  // Antes de leer, apunta los gastos fijos que ya tocan (no hace nada si no hay ninguno pendiente).
  const day = today();
  if (generate === 'always' || !generatedToday(userId, day)) {
    const [generated, generatedPersonal] = await Promise.all([
      supabase.rpc('generate_recurring_expenses', { p_today: day }),
      supabase.rpc('generate_personal_recurring', { p_today: day }),
    ]);
    if (generated.error) throw generated.error;
    if (generatedPersonal.error) throw generatedPersonal.error;
    markGenerated(userId, day);
  }
  const startedAt = Date.now();
  const data = (await loadParts(h, userId, ALL_KEYS)) as HouseholdData;
  return { status: 'ready', data, fetchedAt: Object.fromEntries(ALL_KEYS.map((k) => [k, startedAt])) };
}

/**
 * Carga todo el espacio compartido. Si hay copia en el móvil se enseña al momento y los datos al
 * día llegan detrás. Después, cuando la otra persona cambia algo, solo se vuelve a leer lo que
 * ha cambiado; y al volver a la app, solo si hace más de un minuto de la última carga.
 */
export function useHousehold(userId: string) {
  const [state, setState] = useState<LoadState>(() => {
    const copy = readSnapshot(userId);
    return copy ? { status: 'ready', data: copy, fromCopy: true, fetchedAt: {} } : { status: 'loading' };
  });
  const lastLoadAt = useRef(0);

  const load = useCallback(async (generate: 'always' | 'daily') => {
    lastLoadAt.current = Date.now();
    try {
      const next = await loadHousehold(userId, { generate });
      setState((prev) => {
        if (next.status !== 'ready' || prev.status !== 'ready' || prev.data.household.id !== next.data.household.id) return next;
        // Lo que llegara por el tiempo real mientras tanto y sea más nuevo, se queda.
        const merged = mergeParts(prev.data, prev.fetchedAt ?? {}, next.data, Math.min(...Object.values(next.fetchedAt ?? {})));
        return { status: 'ready', data: merged.data, fetchedAt: merged.fetchedAt };
      });
    } catch (err) {
      reportError(err, 'cargar los datos');
      const message = errorMessage(err);
      // Si ya había datos (p. ej. al volver a la app sin cobertura), se quedan en pantalla
      // para no perder lo que se estuviera escribiendo; solo se avisa. Si la app se abre sin
      // conexión, se enseña la copia de la última vez.
      setState((prev) => {
        // Con la copia del móvil en pantalla, un fallo que no es de conexión (p. ej. la sesión ya
        // no vale) se enseña como fallo, igual que si no hubiera copia.
        if (prev.status === 'ready' && prev.fromCopy && !prev.stale && !isOfflineError(err)) return { status: 'error', message };
        if (prev.status === 'ready') return { ...prev, stale: true };
        const copy = readSnapshot(userId);
        return copy ? { status: 'ready', data: copy, stale: true, fromCopy: true, fetchedAt: {} } : { status: 'error', message };
      });
    }
  }, [userId]);

  /** Recarga completa, la que usan las pantallas al guardar algo. */
  const reload = useCallback(() => load('always'), [load]);

  const householdId = state.status === 'ready' ? state.data.household.id : null;

  /** Vuelve a leer solo algunas partes (p. ej. los gastos tras apuntar uno). */
  const refresh = useCallback(async (keys: DataKey[]) => {
    if (!householdId || keys.length === 0) return;
    const startedAt = Date.now();
    try {
      const part = await loadParts(householdId, userId, keys);
      setState((prev) => {
        if (prev.status !== 'ready' || prev.data.household.id !== householdId) return prev;
        const merged = mergeParts(prev.data, prev.fetchedAt ?? {}, part, startedAt);
        return { ...prev, data: merged.data, fetchedAt: merged.fetchedAt, stale: false };
      });
    } catch (err) {
      reportError(err, 'actualizar los datos');
      setState((prev) => (prev.status === 'ready' ? { ...prev, stale: true } : prev));
    }
  }, [householdId, userId]);

  // La copia del móvil se guarda cada vez que llegan datos al día.
  useEffect(() => {
    if (state.status === 'ready' && !state.fromCopy) saveSnapshot(userId, state.data);
  }, [state, userId]);

  useEffect(() => {
    void load('daily');
    const onVisible = () => {
      if (document.visibilityState === 'visible' && shouldReloadOnReturn(lastLoadAt.current, Date.now())) void load('daily');
    };
    const onOnline = () => void load('daily');
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [load]);

  // Tiempo real: cuando la otra persona cambia algo, se vuelve a leer solo esa parte (con un
  // pequeño margen para agrupar varios cambios seguidos). RLS decide qué eventos llegan.
  useEffect(() => {
    if (!householdId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pending = new Set<DataKey>();
    let full = false;
    const flush = () => {
      if (full) void load('daily');
      else void refresh([...pending]);
      pending.clear();
      full = false;
    };
    const schedule = (payload: { table: string }) => {
      const key = TABLE_KEY[payload.table];
      // Si cambian los miembros del espacio (alguien entra o sale), mejor cargarlo todo.
      if (!key || key === 'members') full = true;
      else pending.add(key);
      clearTimeout(timer);
      timer = setTimeout(flush, 400);
    };
    const channel = supabase.channel(`hogar-${householdId}`);
    for (const table of SHARED_TABLES) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `${table === 'households' ? 'id' : 'household_id'}=eq.${householdId}` }, schedule);
    }
    // Los borrados no se pueden filtrar por hogar (solo traen el id de la fila), así que se
    // escuchan aparte; como mucho provocan una lectura de más.
    for (const table of [...SHARED_TABLES.filter((t) => t !== 'households' && t !== 'invitations'), ...PERSONAL_TABLES]) {
      channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, schedule);
    }
    // Lo personal solo llega a la propia cuenta (RLS), por si se usa en dos dispositivos.
    for (const table of PERSONAL_TABLES) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `user_id=eq.${userId}` }, schedule);
    }
    // Si la conexión del tiempo real se corta y vuelve, se han podido perder avisos: se carga todo.
    let subscribedOnce = false;
    channel.subscribe((status) => {
      if (status !== 'SUBSCRIBED') return;
      if (subscribedOnce) void load('daily');
      subscribedOnce = true;
    });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [householdId, load, refresh, userId]);

  return { state, reload, refresh };
}
