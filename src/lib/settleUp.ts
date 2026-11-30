import { balanceFor, expenseEffect, roundBalance, settlementEffect } from './balance';
import { addDays } from './dates';
import type { Expense, Settlement } from './types';

/*
 * Aviso para saldar: cuando uno le debe al otro bastante dinero, o hace mucho que no os
 * pasáis lo pendiente, la app lo recuerda (en Inicio y, cada mañana, con un aviso al móvil
 * desde la función «avisar», que repite estas mismas cuentas).
 */

/** A partir de este saldo se avisa aunque haga poco del último saldo (50 €). */
export const SETTLE_AMOUNT_CENTS = 5000;
/** Días con saldo pendiente a partir de los que se avisa, sea cual sea la cifra. */
export const SETTLE_DAYS = 30;
/** Por debajo de esto (1 €) no merece la pena avisar. */
export const SETTLE_MIN_CENTS = 100;
/** «Más tarde» deja de avisar en este móvil durante estos días. */
export const SNOOZE_DAYS = 7;

export interface SettleNudge {
  /** Saldo redondeado: positivo, tu pareja te pasa; negativo, le pasas tú. */
  cents: number;
  /** Primer día con saldo pendiente desde la última vez que estabais en paz. */
  since: string;
  days: number;
  reason: 'amount' | 'time';
}

/** Días entre dos fechas YYYY-MM-DD (b - a). */
export function daysBetween(a: string, b: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}

/**
 * Desde qué día hay saldo pendiente: se recorren gastos y reembolsos por fecha y se mira la
 * última vez que el saldo pasó por cero. null si ahora mismo estáis en paz.
 */
export function unsettledSince(me: string, expenses: Expense[], settlements: Settlement[]): string | null {
  const steps = [
    ...expenses.map((e) => ({ date: e.spent_on, order: 0, delta: expenseEffect(me, e) })),
    ...settlements.map((s) => ({ date: s.paid_on, order: 1, delta: settlementEffect(me, s) })),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order));
  let running = 0;
  let since: string | null = null;
  for (const step of steps) {
    running += step.delta;
    if (roundBalance(running) === 0) since = null;
    else if (since == null) since = step.date;
  }
  return since;
}

/** ¿Toca avisar para saldar? null si no. */
export function settleNudge(me: string, expenses: Expense[], settlements: Settlement[], todayIso: string): SettleNudge | null {
  const cents = roundBalance(balanceFor(me, expenses, settlements));
  if (Math.abs(cents) < SETTLE_MIN_CENTS) return null;
  const since = unsettledSince(me, expenses, settlements) ?? todayIso;
  const days = Math.max(0, daysBetween(since, todayIso));
  if (Math.abs(cents) >= SETTLE_AMOUNT_CENTS) return { cents, since, days, reason: 'amount' };
  if (days >= SETTLE_DAYS) return { cents, since, days, reason: 'time' };
  return null;
}

const SNOOZE_KEY = 'gastos.saldarLuego';

/** Hasta qué día no se avisa en este móvil, si se pulsó «Más tarde». */
export function snoozedUntil(household: string): string | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SNOOZE_KEY) ?? 'null') as { household?: unknown; until?: unknown } | null;
    return raw && raw.household === household && typeof raw.until === 'string' ? raw.until : null;
  } catch {
    return null;
  }
}

export function snooze(household: string, todayIso: string): void {
  try {
    localStorage.setItem(SNOOZE_KEY, JSON.stringify({ household, until: addDays(todayIso, SNOOZE_DAYS) }));
  } catch {
    // Sin almacenamiento: el aviso volverá a salir, sin más.
  }
}

/** El aviso en una frase corta: «Lleváis 34 días sin saldar» o «Ya son 62,40 € pendientes». */
export function nudgeTitle(n: SettleNudge): string {
  if (n.reason === 'time') return `Lleváis ${n.days} días sin saldar`;
  return n.days >= 2 ? `Toca saldar: van ${n.days} días acumulando` : 'Toca saldar cuentas';
}
