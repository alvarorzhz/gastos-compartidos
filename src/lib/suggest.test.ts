import { describe, expect, it } from 'vitest';
import { checkDefaultCategory, suggestForNote } from './suggest';
import type { Expense, Member } from './types';

let n = 0;
const exp = (note: string, category_id: string, paid_by: string, spent_on: string, owed_cents: number | null = null, amount_cents = 1000): Expense => ({
  id: String(++n), household_id: 'h', amount_cents, spent_on, category_id, paid_by, owed_cents, note,
  recurring_id: null, created_by: paid_by, created_at: spent_on + 'T10:00:00Z', updated_at: '',
});

const members: Member[] = [
  { household_id: 'h', user_id: 'a', display_name: 'Alvaro' },
  { household_id: 'h', user_id: 'b', display_name: 'Ana' },
];
const categories = [
  { id: 'super', name: 'Supermercado', archived: false },
  { id: 'casa', name: 'Casa', archived: false },
  { id: 'coche', name: 'Transporte', archived: false },
  { id: 'viejo', name: 'Viejo', archived: true },
];
const ctx = (expenses: Expense[], me = 'a') => ({ expenses, categories, members, me });

describe('suggestForNote', () => {
  it('copia categoría, quien suele pagar y el reparto de otras veces', () => {
    const list = [
      exp('Mercadona', 'super', 'b', '2026-10-01', 1000),
      exp('mercadona', 'super', 'b', '2026-10-08', 1000),
      exp('Mercadona', 'super', 'a', '2026-09-20'),
    ];
    // La última vez pagó Ana y era todo de Alvaro.
    expect(suggestForNote('Mercadona', ctx(list))).toEqual({
      categoryId: 'super', paidBy: 'b', split: { mode: 'percent', myShare: '100' }, from: 'history',
    });
  });

  it('un reparto antiguo raro (40 %) se propone a medias', () => {
    const list = [exp('Mercadona', 'super', 'b', '2026-10-08', 400)];
    expect(suggestForNote('Mercadona', ctx(list))?.split).toEqual({ mode: 'equal', myShare: '50' });
  });

  it('acepta el principio del concepto y elige el más usado', () => {
    const list = [exp('Mercadona', 'super', 'a', '2026-10-01'), exp('Mercadona', 'super', 'a', '2026-10-02'), exp('Mercería', 'casa', 'a', '2026-10-03')];
    expect(suggestForNote('mer', ctx(list))?.categoryId).toBe('super');
  });

  it('no cambia quién paga si va alternando', () => {
    const list = [exp('Cena', 'super', 'a', '2026-10-01'), exp('Cena', 'super', 'b', '2026-10-02')];
    expect(suggestForNote('Cena', ctx(list))?.paidBy).toBeNull();
  });

  it('sin historial reconoce el comercio', () => {
    expect(suggestForNote('Repsol', ctx([]))).toEqual({ categoryId: 'coche', paidBy: null, split: null, from: 'rules' });
  });

  it('ignora categorías archivadas y textos cortos', () => {
    expect(suggestForNote('Lo de siempre', ctx([exp('Lo de siempre', 'viejo', 'a', '2026-10-01')]))).toBeNull();
    expect(suggestForNote('me', ctx([exp('me', 'super', 'a', '2026-10-01')]))).toBeNull();
  });
});

describe('checkDefaultCategory', () => {
  const cats = [
    { id: 'casa', name: 'Casa', archived: false },
    { id: 'rest', name: 'Restaurantes', archived: false },
    { id: 'coche', name: 'Transporte', archived: false },
  ];
  const c = (expenses: Expense[]) => ({ expenses, categories: cats, members, me: 'a' });

  it('avisa si el concepto parece de otra categoría', () => {
    expect(checkDefaultCategory('Restaurante Pili', 'casa', c([]))).toEqual({ betterId: 'rest' });
    expect(checkDefaultCategory('Cena con Ana', 'casa', c([]))).toEqual({ betterId: 'rest' });
  });

  it('aprende de las palabras de otras veces ("Pili" se apuntó en Restaurantes)', () => {
    const list = [exp('Comida en Pili', 'rest', 'a', '2026-10-01'), exp('Pili', 'rest', 'b', '2026-11-01')];
    expect(checkDefaultCategory('Cumple en Pili', 'casa', c(list))).toEqual({ betterId: 'rest' });
  });

  it('avisa sin propuesta si no sabe de qué es o no hay concepto', () => {
    expect(checkDefaultCategory('Pili', 'casa', c([]))).toEqual({ betterId: null });
    expect(checkDefaultCategory('', 'casa', c([]))).toEqual({ betterId: null });
  });

  it('no avisa si algo dice que sí es de Casa', () => {
    expect(checkDefaultCategory('Ikea', 'casa', c([]))).toBeUndefined();
    expect(checkDefaultCategory('Sábanas nuevas', 'casa', c([]))).toBeUndefined();
    expect(checkDefaultCategory('Regalo tía', 'casa', c([exp('Regalo tía', 'casa', 'a', '2026-10-01')]))).toBeUndefined();
  });
});
