import { describe, expect, it } from 'vitest';
import {
  addDaysIso, addMonth, backupStaleText, balanceSentence, budgetAlertText, challengeHalfway, challengeMessage, errorsMessage, expenseMessage, field, joinList, madridDate, monthName, parseBody, settleReminder, wants,
  type NewExpense,
} from './index';

// Intl usa un espacio fino antes de «€».
const clean = (s: string | null) => s?.replace(/\s/g, ' ') ?? null;

function expense(id: string, amount_cents: number, note: string | null = null): NewExpense {
  return { id, amount_cents, spent_on: '2026-10-05', category_id: 'super', note };
}

describe('lo que manda quien llama', () => {
  it('lee JSON', () => {
    expect(parseBody('{"test":true}')).toEqual({ test: true });
  });
  it('lee el formulario del atajo del iPhone', () => {
    expect(parseBody('importe=12,30&tienda=Mercadona')).toEqual({ importe: '12,30', tienda: 'Mercadona' });
  });
  it('sin cuerpo, o con algo que no es un objeto, devuelve un objeto vacío', () => {
    expect(parseBody('')).toEqual({});
    expect(parseBody('null')).toEqual({});
    expect(parseBody('[1,2]')).toEqual({});
    expect(parseBody('42')).toEqual({});
  });
  it('los campos del atajo pueden llegar como número, texto o nada', () => {
    expect(field(12.3)).toBe('12.3');
    expect(field('12,30')).toBe('12,30');
    expect(field(undefined)).toBe('');
    expect(field({})).toBe('');
  });
});

describe('aviso a la pareja', () => {
  const name = (id: string) => (id === 'super' ? 'Supermercado' : undefined);

  it('un gasto: importe, concepto y categoría', () => {
    const m = expenseMessage('Ana', [expense('e1', 2340, 'Mercadona')], name);
    expect(clean(m.title)).toBe('Ana apuntó 23,40 €');
    expect(m.body).toBe('Mercadona · Supermercado');
    expect(m.tag).toBe('gasto-e1');
  });
  it('sin concepto, solo la categoría', () => {
    expect(expenseMessage('Ana', [expense('e1', 500)], name).body).toBe('Supermercado');
  });
  it('varios gastos: cuántos y el total', () => {
    const m = expenseMessage('Ana', [expense('e1', 1000), expense('e2', 250)], name);
    expect(m.title).toBe('Ana apuntó 2 gastos');
    expect(clean(m.body)).toBe('En total, 12,50 €');
  });
});

describe('avisos de presupuesto', () => {
  it('avisa al cruzar el % de aviso', () => {
    expect(clean(budgetAlertText(8000, 9200, 10000, 90))).toBe('Lleváis el 92 % del presupuesto: 92,00 € de 100,00 €.');
  });
  it('no repite si ya se había pasado el % de aviso', () => {
    expect(budgetAlertText(9100, 9500, 10000, 90)).toBeNull();
  });
  it('avisa al pasarse del límite, aunque a la vez cruce el % de aviso', () => {
    expect(clean(budgetAlertText(8000, 10500, 10000, 90))).toBe('Os habéis pasado del presupuesto: 105,00 € de 100,00 € (105 %).');
  });
  it('justo en el límite aún no se ha pasado', () => {
    expect(budgetAlertText(9500, 10000, 10000, 100)).toContain('100 %');
    expect(budgetAlertText(9500, 10000, 10000, 100)).not.toContain('pasado');
  });
  it('sin presupuesto no avisa', () => {
    expect(budgetAlertText(0, 5000, 0, 90)).toBeNull();
  });
});

describe('saldo en una frase', () => {
  const a = { user_id: 'a', display_name: 'Alvaro' };
  const b = { user_id: 'b', display_name: 'Patri' };

  it('a medias: quien no pagó debe la mitad', () => {
    expect(clean(balanceSentence(a, b, [{ amount_cents: 5000, owed_cents: null, paid_by: 'a' }], []))).toBe('Para quedar en paz, Patri le pasa 25,00 € a Alvaro.');
  });
  it('usa owed_cents cuando el reparto no es a medias', () => {
    expect(clean(balanceSentence(a, b, [{ amount_cents: 5000, owed_cents: 5000, paid_by: 'b' }], []))).toBe('Para quedar en paz, Alvaro le pasa 50,00 € a Patri.');
  });
  it('los reembolsos cuentan', () => {
    const expenses = [{ amount_cents: 5000, owed_cents: null, paid_by: 'a' }];
    expect(balanceSentence(a, b, expenses, [{ amount_cents: 2500, from_user: 'b', to_user: 'a' }])).toBe('Estáis en paz.');
  });
});

describe('fechas y textos', () => {
  it('suma meses y días cruzando el año', () => {
    expect(addMonth('2026-12-01')).toBe('2027-01-01');
    expect(addMonth('2026-02-01')).toBe('2026-03-01');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysIso('2026-12-28', 7)).toBe('2027-01-04');
  });
  it('la fecha de hoy es la de España', () => {
    expect(madridDate(new Date('2026-10-27T23:30:00Z'))).toBe('2026-10-28');
    expect(madridDate(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01');
  });
  it('nombre del mes con mayúscula', () => {
    expect(monthName('2026-10-01')).toBe('Octubre');
  });
  it('lista con «y»', () => {
    expect(joinList([])).toBe('');
    expect(joinList(['Luz'])).toBe('Luz');
    expect(joinList(['Luz', 'Agua', 'Gas'])).toBe('Luz, Agua y Gas');
  });
});

describe('retos de pareja', () => {
  it('avisa a la pareja de la propuesta y a quien propuso de que se acepta', () => {
    expect(challengeMessage('proposed', 'Una semana sin pedir comida a domicilio', 'Ana')).toMatchObject({
      title: 'Ana te propone un reto', body: 'Una semana sin pedir comida a domicilio. Entra para aceptarlo.', url: '/#inicio',
    });
    expect(challengeMessage('accepted', 'Súper por debajo de 300 €', 'Bea').title).toBe('Bea acepta el reto 💪');
    expect(challengeMessage('end', 'Reto').body).toBe('Reto. Entrad a ver si lo habéis conseguido.');
  });
  it('el aviso de mitad sale desde la mitad hasta el final, y no en retos cortos', () => {
    expect(challengeHalfway('2026-11-01', '2026-11-30', '2026-11-15')).toBe(false);
    expect(challengeHalfway('2026-11-01', '2026-11-30', '2026-11-16')).toBe(true);
    expect(challengeHalfway('2026-11-01', '2026-11-30', '2026-12-01')).toBe(false);
    expect(challengeHalfway('2026-10-29', '2026-11-04', '2026-11-01')).toBe(true);
    expect(challengeHalfway('2026-10-29', '2026-10-31', '2026-10-31')).toBe(false);
  });
});

describe('aviso para saldar', () => {
  const a = { user_id: 'a', display_name: 'Alvaro' };
  const b = { user_id: 'b', display_name: 'Patri' };
  const e = (amount_cents: number, paid_by: string, spent_on: string) => ({ amount_cents, owed_cents: null, paid_by, spent_on });

  it('avisa con 50 € o más pendientes', () => {
    const m = settleReminder(a, b, [e(12000, 'a', '2026-11-20')], [], '2026-11-21');
    expect(m?.title).toBe('Toca saldar cuentas 🤝');
    expect(clean(m!.body)).toBe('Para quedar en paz, Patri le pasa 60,00 € a Alvaro. Cuando os lo paséis, tocad «Ya está saldado» en Inicio.');
  });
  it('con poco, solo a los 30 días desde la última vez en paz', () => {
    const expenses = [e(2000, 'a', '2026-09-01'), e(2000, 'b', '2026-09-05'), e(2000, 'b', '2026-10-10')];
    expect(settleReminder(a, b, expenses, [], '2026-11-08')).toBeNull();
    expect(settleReminder(a, b, expenses, [], '2026-11-09')?.title).toBe('Lleváis 30 días sin saldar');
  });
  it('saldar un importe impar deja medio céntimo, que ya es estar en paz', () => {
    const settled = [{ amount_cents: 618, from_user: 'b', to_user: 'a', paid_on: '2026-10-05' }];
    expect(balanceSentence(a, b, [e(1235, 'a', '2026-10-01')], settled)).toBe('Estáis en paz.');
    // Un gasto pequeño después no hace saltar «Lleváis N días» contando desde octubre.
    expect(settleReminder(a, b, [e(1235, 'a', '2026-10-01'), e(300, 'a', '2026-11-20')], settled, '2026-11-25')).toBeNull();
  });
  it('nada si estáis en paz o es menos de 1 €', () => {
    expect(settleReminder(a, b, [e(20000, 'a', '2026-01-01')], [{ amount_cents: 10000, from_user: 'b', to_user: 'a', paid_on: '2026-01-02' }], '2026-11-01')).toBeNull();
    expect(settleReminder(a, b, [e(150, 'a', '2026-01-01')], [], '2026-11-01')).toBeNull();
  });
});

describe('avisos de errores y del servidor', () => {
  const names: Record<string, string> = { a: 'Alvaro', p: 'Patri' };
  const nameOf = (id: string) => names[id] ?? 'sin espacio';

  it('un error: quién, qué y dónde', () => {
    const m = errorsMessage([{ user_id: 'p', message: 'No se pudo guardar', place: 'gastos', app_version: '3.35.0' }], nameOf);
    expect(m.title).toBe('Error en la app (Patri)');
    expect(m.body).toBe('No se pudo guardar · gastos · versión 3.35.0');
    expect(m.tag).toBe('errores');
  });

  it('varios errores: resumidos, con quién los tuvo', () => {
    const e = (user_id: string, message: string) => ({ user_id, message, place: null, app_version: null });
    const m = errorsMessage([e('p', 'Uno'), e('a', 'Dos'), e('p', 'Tres'), e('p', 'Cuatro')], nameOf);
    expect(m.title).toBe('4 errores en la app (Patri y Alvaro)');
    expect(m.body).toBe('Uno · Dos · Tres…');
  });

  it('corta los mensajes largos', () => {
    const m = errorsMessage([{ user_id: 'x', message: 'a'.repeat(300), place: null, app_version: null }], nameOf);
    expect(m.title).toBe('Error en la app (sin espacio)');
    expect(m.body.length).toBe(140);
  });

  it('avisa de las copias solo tras dos noches sin copia', () => {
    const now = new Date('2026-12-11T08:00:00Z');
    expect(backupStaleText(null, now)).toBeNull();
    expect(backupStaleText('2026-12-11T03:00:00Z', now)).toBeNull();
    expect(backupStaleText('2026-12-09T08:00:00Z', now)).toBeNull();
    expect(backupStaleText('2026-12-08T03:00:00Z', now)).toContain('hace 3 días');
  });
});

describe('wants', () => {
  it('se salta lo que ese móvil apagó en «Lo que usáis»', () => {
    expect(wants({}, 'retos')).toBe(true);
    expect(wants({ muted: null }, 'historias')).toBe(true);
    expect(wants({ muted: ['historias'] }, 'retos')).toBe(true);
    expect(wants({ muted: ['retos', 'mapa'] }, 'retos')).toBe(false);
  });
});
