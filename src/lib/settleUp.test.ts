import { beforeEach, describe, expect, it, vi } from 'vitest';
import { daysBetween, nudgeTitle, settleNudge, snooze, snoozedUntil, unsettledSince } from './settleUp';
import type { Expense, Settlement } from './types';

const A = 'user-a';
const B = 'user-b';

function expense(id: string, paid_by: string, amount_cents: number, spent_on: string): Expense {
  return {
    id, household_id: 'h', amount_cents, spent_on, category_id: 'c', paid_by,
    owed_cents: null, note: null, recurring_id: null, created_by: paid_by, created_at: '', updated_at: '',
  };
}

function settlement(from_user: string, to_user: string, amount_cents: number, paid_on: string): Settlement {
  return { id: 's-' + paid_on, household_id: 'h', amount_cents, paid_on, from_user, to_user, note: null, created_by: from_user, created_at: '' };
}

describe('daysBetween', () => {
  it('cuenta días aunque cambie la hora (octubre)', () => {
    expect(daysBetween('2026-10-20', '2026-11-03')).toBe(14);
    expect(daysBetween('2026-11-03', '2026-11-03')).toBe(0);
  });
});

describe('unsettledSince', () => {
  it('es el primer gasto si nunca habéis saldado', () => {
    expect(unsettledSince(A, [expense('1', A, 1000, '2026-10-05'), expense('2', A, 1000, '2026-10-09')], [])).toBe('2026-10-05');
  });

  it('empieza de nuevo después de quedar en paz', () => {
    const expenses = [expense('1', A, 2000, '2026-10-01'), expense('2', B, 4000, '2026-10-20')];
    const settlements = [settlement(B, A, 1000, '2026-10-10')];
    expect(unsettledSince(A, expenses, settlements)).toBe('2026-10-20');
  });

  it('también vale quedar en paz sin reembolso (gastos que se compensan)', () => {
    const expenses = [expense('1', A, 2000, '2026-10-01'), expense('2', B, 2000, '2026-10-03'), expense('3', B, 600, '2026-10-15')];
    expect(unsettledSince(A, expenses, [])).toBe('2026-10-15');
  });

  it('saldar un importe impar (medio céntimo) cuenta como quedar en paz', () => {
    const expenses = [expense('1', A, 1235, '2026-10-01'), expense('2', A, 300, '2026-11-20')];
    expect(unsettledSince(A, expenses, [settlement(B, A, 618, '2026-10-05')])).toBe('2026-11-20');
  });

  it('null si estáis en paz', () => {
    expect(unsettledSince(A, [expense('1', A, 2000, '2026-10-01')], [settlement(B, A, 1000, '2026-10-02')])).toBeNull();
  });
});

describe('settleNudge', () => {
  it('avisa al pasar de 50 € aunque sea reciente', () => {
    const n = settleNudge(A, [expense('1', A, 12000, '2026-11-10')], [], '2026-11-12');
    expect(n).toEqual({ cents: 6000, since: '2026-11-10', days: 2, reason: 'amount' });
    expect(nudgeTitle(n!)).toBe('Toca saldar: van 2 días acumulando');
  });

  it('avisa a quien debe con el saldo en negativo', () => {
    expect(settleNudge(B, [expense('1', A, 12000, '2026-11-10')], [], '2026-11-10')?.cents).toBe(-6000);
  });

  it('con poco dinero, solo tras 30 días', () => {
    const expenses = [expense('1', A, 2000, '2026-10-01')];
    expect(settleNudge(A, expenses, [], '2026-10-30')).toBeNull();
    const n = settleNudge(A, expenses, [], '2026-10-31');
    expect(n).toMatchObject({ cents: 1000, days: 30, reason: 'time' });
    expect(nudgeTitle(n!)).toBe('Lleváis 30 días sin saldar');
  });

  it('no avisa por menos de 1 €', () => {
    expect(settleNudge(A, [expense('1', A, 150, '2026-01-01')], [], '2026-11-01')).toBeNull();
  });

  it('no avisa si estáis en paz', () => {
    expect(settleNudge(A, [expense('1', A, 20000, '2026-10-01')], [settlement(B, A, 10000, '2026-10-02')], '2026-11-30')).toBeNull();
  });
});

describe('«Más tarde»', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  });

  it('se guarda una semana para ese espacio', () => {
    snooze('h1', '2026-11-28');
    expect(snoozedUntil('h1')).toBe('2026-12-05');
    expect(snoozedUntil('h2')).toBeNull();
  });

  it('sin nada guardado, no hay pausa', () => {
    localStorage.setItem('gastos.saldarLuego', '{roto');
    expect(snoozedUntil('h1')).toBeNull();
  });
});
