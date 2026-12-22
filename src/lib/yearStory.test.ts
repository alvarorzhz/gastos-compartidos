import { describe, expect, it } from 'vitest';
import type { StorySlide } from './monthStory';
import type { Budget, Category, Expense } from './types';
import type { HouseholdData } from './useHousehold';
import { hasYearStory, monthsOfYear, yearStory, yearToOffer } from './yearStory';

const cat = (id: string): Category => ({ id, household_id: 'h', name: id, archived: false, alert_percent: 90 });
let seq = 0;
const exp = (category_id: string, spent_on: string, amount_cents: number, note: string | null = null, extra: Partial<Expense> = {}): Expense => ({
  id: String(++seq), household_id: 'h', amount_cents, spent_on, category_id, paid_by: 'a',
  owed_cents: null, note, recurring_id: null, created_by: 'a', created_at: '', updated_at: '', ...extra,
});

function household(expenses: Expense[], extra: Partial<HouseholdData> = {}): HouseholdData {
  return {
    household: { id: 'h', name: 'Casa', currency: 'EUR', default_split_user: null, default_split_percent: null },
    members: [{ household_id: 'h', user_id: 'a', display_name: 'Ana' }, { household_id: 'h', user_id: 'b', display_name: 'Bea' }],
    invitation: null,
    categories: [cat('Súper'), cat('Ocio')],
    expenses,
    settlements: [],
    budgets: [],
    recurring: [],
    personal: [],
    personalRecurring: [],
    personalBudgets: [],
    goals: [],
    contributions: [],
    events: [],
    reactions: [],
    challenges: [],
    wishes: [],
    wishVotes: [],
    ...extra,
  };
}

const find = <K extends StorySlide['kind']>(slides: StorySlide[], kind: K) =>
  slides.find((s) => s.kind === kind) as Extract<StorySlide, { kind: K }> | undefined;

describe('yearToOffer', () => {
  it('desde el 15 de diciembre, el año que se acaba; en enero, el que terminó', () => {
    expect(yearToOffer('2026-12-14')).toBeNull();
    expect(yearToOffer('2026-12-15')).toBe('2026');
    expect(yearToOffer('2027-01-31')).toBe('2026');
    expect(yearToOffer('2027-02-01')).toBeNull();
  });
});

describe('yearStory', () => {
  it('sin gastos ese año no hay historia', () => {
    const data = household([exp('Súper', '2025-12-31', 1000)]);
    expect(hasYearStory(data, '2026')).toBe(false);
    expect(yearStory(data, 'a', '2026', [], '2027-01-02').slides).toEqual([]);
  });

  it('cuenta el año entero y lo compara con el anterior', () => {
    const data = household([
      exp('Súper', '2025-06-01', 50000),
      exp('Súper', '2026-01-10', 20000, 'Mercadona'),
      exp('Ocio', '2026-07-04', 90000, 'Viaje'),
      exp('Súper', '2026-07-20', 10000, 'Mercadona'),
      exp('Súper', '2026-11-02', 5000, 'Mercadona', { paid_by: 'b' }),
    ]);
    const story = yearStory(data, 'a', '2026', [], '2027-01-02');
    expect(story.partial).toBe(false);
    expect(story.slides[0]).toEqual({ kind: 'intro', spentCents: 125000, count: 4, activeDays: 4 });
    expect(find(story.slides, 'total')).toMatchObject({ spentCents: 125000, previousCents: 50000, history: [{ month: '2025', cents: 50000 }, { month: '2026', cents: 125000 }] });

    const months = find(story.slides, 'months')!;
    expect(months.months).toHaveLength(12);
    expect(months.top).toEqual({ month: '2026-07-01', cents: 100000 });
    expect(months.low).toEqual({ month: '2026-11-01', cents: 5000 });

    expect(find(story.slides, 'category')).toMatchObject({ name: 'Ocio', cents: 90000 });
    expect(find(story.slides, 'place')).toMatchObject({ name: 'Mercadona', visits: 3 });
    expect(find(story.slides, 'biggest')).toMatchObject({ cents: 90000, note: 'Viaje' });
    expect(find(story.slides, 'payers')!.paidBy).toEqual([
      { userId: 'a', cents: 120000, share: 0.96 },
      { userId: 'b', cents: 5000, share: 0.04 },
    ]);
    const outro = story.slides[story.slides.length - 1];
    expect(outro).toMatchObject({ kind: 'outro', spentCents: 125000 });
    expect(outro.kind === 'outro' && outro.highlights).toContain('El mes más caro: julio');
  });

  it('con el año en curso, solo los meses hasta hoy y sin contar el mes que va', () => {
    const data = household([exp('Súper', '2026-10-10', 30000), exp('Súper', '2026-12-03', 1000)]);
    const story = yearStory(data, 'a', '2026', [], '2026-12-16');
    expect(story.partial).toBe(true);
    const months = find(story.slides, 'months')!;
    expect(months.months.map((m) => m.month)).toEqual(monthsOfYear('2026'));
    // Diciembre aún no ha terminado: no cuenta como «el mes más tranquilo».
    expect(months.low).toBeNull();
  });

  it('el mes en que empezasteis a medias no sale como el más tranquilo', () => {
    const data = household([exp('Súper', '2026-10-18', 9000), exp('Súper', '2026-11-05', 62000), exp('Súper', '2026-12-08', 40000)]);
    const months = find(yearStory(data, 'a', '2026', [], '2027-01-02').slides, 'months')!;
    expect(months.top).toEqual({ month: '2026-11-01', cents: 62000 });
    expect(months.low).toEqual({ month: '2026-12-01', cents: 40000 });
    // Si se empezó en la primera semana del mes, ese mes sí cuenta.
    const early = household([exp('Súper', '2026-10-03', 9000), exp('Súper', '2026-11-05', 62000), exp('Súper', '2026-12-08', 40000)]);
    expect(find(yearStory(early, 'a', '2026', [], '2027-01-02').slides, 'months')!.low).toEqual({ month: '2026-10-01', cents: 9000 });
  });

  it('cuenta los meses dentro del presupuesto', () => {
    const budgets: Budget[] = [{ household_id: 'h', category_id: 'Súper', month: '2026-01-01', amount_cents: 30000 }];
    const data = household([
      exp('Súper', '2026-01-10', 20000),
      exp('Súper', '2026-02-10', 40000),
      exp('Súper', '2026-03-10', 25000),
    ], { budgets });
    const slide = find(yearStory(data, 'a', '2026', [], '2027-01-05').slides, 'budgetYear')!;
    // Enero a diciembre con límite de 300 €: dentro todos menos febrero.
    expect(slide).toEqual({ kind: 'budgetYear', monthsOk: 11, monthsWithBudget: 12, leftoverCents: 12 * 30000 - 85000 });
  });

  it('solo los gastos de ese año, aunque haya de otros', () => {
    const data = household([exp('Súper', '2026-05-05', 1000), exp('Súper', '2027-01-01', 999999)]);
    expect(yearStory(data, 'a', '2026', [], '2027-01-02').slides[0]).toMatchObject({ spentCents: 1000, count: 1 });
  });
});
