import type { Expense } from './types';

/*
 * Gastos recién guardados desde este móvil. Se enseñan al momento, sin esperar a volver a leer
 * los gastos de Supabase; en cuanto llega una lectura empezada después de guardar, ya vienen en
 * ella y se olvidan.
 */
const saved = new Map<string, { row: Expense; at: number }>();

export function rememberSaved(row: Expense, at = Date.now()): void {
  saved.set(row.id, { row, at });
}

/** Mete los gastos recién guardados en los datos (nuevos o cambiados), en su orden. */
export function withSaved<T extends { expenses: Expense[] }>(data: T, expensesFetchedAt: number | undefined): T {
  if (expensesFetchedAt != null) {
    for (const [id, s] of saved) if (s.at <= expensesFetchedAt) saved.delete(id);
  }
  if (saved.size === 0) return data;
  const missing = [...saved.values()].map((s) => s.row).filter((r) => !data.expenses.some((e) => e.id === r.id));
  const expenses = [...missing, ...data.expenses.map((e) => saved.get(e.id)?.row ?? e)].sort(
    (a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at),
  );
  return { ...data, expenses };
}

/** Para las pruebas. */
export function forgetSaved(): void {
  saved.clear();
}
