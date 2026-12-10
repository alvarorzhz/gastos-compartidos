import { balanceFor, roundBalance } from './balance';
import { monthlySummary, totals } from './budget';
import { addMonths, monthOf } from './dates';
import { breakdown } from './stats';
import { extraordinaryCents, ordinary } from './extraordinary';
import type { HouseholdData } from './useHousehold';

export interface CategoryChange {
  categoryId: string;
  name: string;
  cents: number;
  /** Sin los extraordinarios: lo que se compara con el mes anterior. */
  comparableCents: number;
  previousCents: number;
}

export interface MonthClose {
  month: string;
  spentCents: number;
  budgetCents: number;
  /** Lo gastado en categorías con presupuesto (lo que se compara con él). */
  budgetedSpentCents: number;
  /** Gasto del mes anterior a este, para comparar (sin sus extraordinarios). */
  previousSpentCents: number;
  /** Gastos extraordinarios del mes: no entran en la comparación con el anterior. */
  extraordinaryCents: number;
  /** Categorías del mes, de más a menos gasto, con lo del mes anterior. */
  categories: CategoryChange[];
  /** Categorías que se pasaron de su presupuesto. */
  overBudget: { name: string; overCents: number }[];
  paidBy: { userId: string; cents: number }[];
  /** Saldo pendiente hoy desde el punto de vista de `me` (positivo = te deben). */
  balanceCents: number;
}

export function monthClose(data: HouseholdData, me: string, month: string): MonthClose {
  const previous = addMonths(month, -1);
  const rows = monthlySummary(month, data.categories, data.expenses, data.budgets);
  const prevRows = new Map(monthlySummary(previous, data.categories, ordinary(data.expenses), data.budgets).map((r) => [r.category.id, r.spentCents]));
  const sum = totals(rows);
  const inMonth = data.expenses.filter((e) => monthOf(e.spent_on) === month);
  const extraByCat = new Map<string, number>();
  for (const e of inMonth) if (e.extraordinary) extraByCat.set(e.category_id, (extraByCat.get(e.category_id) ?? 0) + e.amount_cents);
  return {
    month,
    spentCents: sum.spentCents,
    budgetCents: sum.budgetCents,
    budgetedSpentCents: sum.budgetedSpentCents,
    previousSpentCents: [...prevRows.values()].reduce((a, b) => a + b, 0),
    extraordinaryCents: extraordinaryCents(inMonth),
    categories: rows
      .filter((r) => r.spentCents > 0)
      .map((r) => ({
        categoryId: r.category.id,
        name: r.category.name,
        cents: r.spentCents,
        comparableCents: r.spentCents - (extraByCat.get(r.category.id) ?? 0),
        previousCents: prevRows.get(r.category.id) ?? 0,
      })),
    overBudget: rows
      .filter((r) => r.budgetCents != null && r.spentCents > r.budgetCents)
      .map((r) => ({ name: r.category.name, overCents: r.spentCents - (r.budgetCents ?? 0) })),
    paidBy: breakdown(data.expenses, month, (e) => e.paid_by).map((s) => ({ userId: s.id, cents: s.cents })),
    balanceCents: roundBalance(balanceFor(me, data.expenses, data.settlements)),
  };
}
