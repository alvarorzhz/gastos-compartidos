import { beforeEach, describe, expect, it } from 'vitest';
import { forgetSaved, rememberSaved, withSaved } from './justSaved';
import type { Expense } from './types';

const exp = (id: string, spent_on: string, note = ''): Expense =>
  ({ id, spent_on, note, created_at: `${spent_on}T10:00:00Z`, amount_cents: 100 }) as Expense;

beforeEach(forgetSaved);

describe('gastos recién guardados', () => {
  it('sin nada guardado devuelve los mismos datos', () => {
    const data = { expenses: [exp('a', '2026-12-01')] };
    expect(withSaved(data, 0)).toBe(data);
  });

  it('enseña el gasto nuevo en su sitio antes de volver a leer', () => {
    rememberSaved(exp('n', '2026-12-02'), 100);
    const out = withSaved({ expenses: [exp('a', '2026-12-03'), exp('b', '2026-12-01')] }, 50);
    expect(out.expenses.map((e) => e.id)).toEqual(['a', 'n', 'b']);
  });

  it('enseña el gasto cambiado en lugar del de antes', () => {
    rememberSaved(exp('a', '2026-12-01', 'nuevo'), 100);
    const out = withSaved({ expenses: [exp('a', '2026-12-01', 'viejo')] }, 50);
    expect(out.expenses).toHaveLength(1);
    expect(out.expenses[0].note).toBe('nuevo');
  });

  it('se olvida cuando llega una lectura empezada después de guardar', () => {
    rememberSaved(exp('n', '2026-12-02'), 100);
    const data = { expenses: [] as Expense[] };
    expect(withSaved(data, 100)).toBe(data);
    expect(withSaved(data, undefined)).toBe(data);
  });

  it('sigue si la lectura empezó antes de guardar', () => {
    rememberSaved(exp('n', '2026-12-02'), 100);
    expect(withSaved({ expenses: [] as Expense[] }, 99).expenses).toHaveLength(1);
  });
});
