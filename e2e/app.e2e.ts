import { expect, test, type Page } from '@playwright/test';
import { ANA, BEA, openApp, sampleData } from './fakeSupabase';

/** Fallos de JavaScript en la página: cualquiera hace fallar la prueba. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

// En todas las pruebas: nada puede quedar bloqueado por las cabeceras de seguridad (vercel.json).
const blocked = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  blocked.set(page, list);
  page.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) list.push(m.text());
  });
});
test.afterEach(({ page }) => {
  expect(blocked.get(page) ?? []).toEqual([]);
});

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Secciones' });

/** Personal y Ajustes no están en la barra del móvil (3.33.0): se abren tocando tu foto, arriba. */
async function openFromMenu(page: Page, name: 'Personal' | 'Ajustes') {
  await page.getByRole('button', { name: 'Personal y Ajustes' }).click();
  await page.getByRole('dialog', { name: 'Tú' }).getByRole('button', { name: new RegExp('^' + name) }).click();
}

test('sin sesión se ve la pantalla para entrar', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page, { loggedIn: false });
  await expect(page.getByPlaceholder('nombre@ejemplo.com')).toBeVisible();
  expect(errors).toEqual([]);
});

test('todas las secciones se abren sin fallos', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana');

  for (const [tab, heading] of [
    ['Gastos', 'Gastos'],
    ['Compra', 'Lista de la compra'],
    ['Presupuesto', 'Presupuesto'],
    ['Personal', 'Personal'],
    ['Ajustes', 'Ajustes'],
    ['Inicio', 'Ana'],
  ]) {
    if (tab === 'Personal' || tab === 'Ajustes') await openFromMenu(page, tab);
    else await tabs(page).getByRole('button', { name: tab, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
  }
  // En el móvil la barra de abajo solo tiene 4 secciones y el +.
  await expect(tabs(page).getByRole('button', { name: 'Personal', exact: true })).toBeHidden();
  await expect(tabs(page).getByRole('button', { name: 'Ajustes', exact: true })).toBeHidden();
  expect(errors).toEqual([]);
});

test('la web manda las cabeceras de seguridad de vercel.json', async ({ page }) => {
  const response = await page.goto('/');
  const headers = response?.headers() ?? {};
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['content-security-policy']).toContain('connect-src');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-content-type-options']).toBe('nosniff');
});

test('Gastos enseña los movimientos y el saldo', async ({ page }) => {
  await openApp(page);
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await expect(page.getByText('Mercadona')).toBeVisible();
  await expect(page.getByText('Cine')).toBeVisible();
  await page.locator('label', { hasText: /^Saldo$/ }).click();
  await expect(page).toHaveURL(/#saldo/);
});

test('apuntar un gasto lo guarda y sale en la lista', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  await page.getByLabel('Importe').fill('12,50');
  await page.getByLabel(/Concepto/).fill('Panadería');
  await page.getByRole('button', { name: 'Guardar gasto' }).click();

  await expect.poll(() => fake.writes.find((w) => w.what === 'POST expenses')?.body).toMatchObject({ amount_cents: 1250, note: 'Panadería' });
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await expect(page.getByText('Panadería')).toBeVisible();
});

test('un gasto todo de la pareja se guarda entero para ella', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  await page.getByLabel('Importe').fill('20');
  await page.getByLabel(/Concepto/).fill('Regalo');
  await page.getByRole('button', { name: /Reparto/ }).click();
  await expect(page.getByRole('radio', { name: 'A medias' })).toBeChecked();
  await page.getByText('Todo de Bea').click();
  await expect(page.getByText(/Es solo de Bea y lo pagas tú/)).toBeVisible();
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await page.getByRole('button', { name: /^Sí, es de/ }).click();

  await expect.poll(() => fake.writes.find((w) => w.what === 'POST expenses')?.body).toMatchObject({ amount_cents: 2000, paid_by: expect.any(String), owed_cents: 2000 });
});

test('añadir a la lista de la compra', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Compra', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Marcar Leche como comprado' })).toBeVisible();
  const input = page.getByPlaceholder(/Añadir/i);
  await input.fill('Tomates');
  await input.press('Enter');
  await expect.poll(() => fake.writes.some((w) => w.what === 'POST shopping_items')).toBe(true);
  await expect(page.getByRole('button', { name: 'Marcar Tomates como comprado' })).toBeVisible();
});

test('Ajustes: historial de cambios, recuperar un borrado y copias', async ({ page }) => {
  const fake = await openApp(page);
  await openFromMenu(page, 'Ajustes');
  await page.getByRole('button', { name: /Tus datos/ }).click();

  const history = page.getByRole('region', { name: 'Historial de cambios' });
  await expect(history.getByText(/Bea borró 18,00\s€ · Farmacia/)).toBeVisible();
  await expect(history.getByText(/Tú apuntaste 54,20\s€ · Mercadona/)).toBeVisible();
  await history.getByRole('button', { name: 'Recuperar' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'rpc restore_expense')?.body).toEqual({ p_change_id: 2 });
  await expect(page.getByText('Gasto recuperado')).toBeVisible();
  await expect(history.getByRole('button', { name: 'Recuperar' })).toHaveCount(0);

  const backups = page.getByRole('region', { name: 'Copias de seguridad' });
  await expect(backups.getByText('Lo común, de los dos')).toBeVisible();
  const download = page.waitForEvent('download');
  await backups.getByRole('button', { name: /Lo común/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^copia-comun-\d{4}-\d{2}-\d{2}\.json$/);
});

test('copias: si llevan días sin hacerse, se avisa en Inicio y en Ajustes', async ({ page }) => {
  const tables = sampleData();
  const old = new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString();
  tables.backups = [{ id: 1, household_id: tables.backups[0].household_id, user_id: null, taken_at: old, data: {} }];
  await openApp(page, { tables });
  await expect(page.getByText(/La última copia de seguridad es de hace 4 días/)).toBeVisible();
  await page.getByRole('button', { name: 'Ver', exact: true }).click();
  await page.getByRole('button', { name: /Tus datos/ }).click();
  const backups = page.getByRole('region', { name: 'Copias de seguridad' });
  await expect(backups.getByText(/hace 4 días/)).toBeVisible();
});

test('copias: con la de esta noche no hay aviso', async ({ page }) => {
  await openApp(page);
  await expect(tabs(page).getByRole('button', { name: 'Inicio', exact: true })).toBeVisible();
  await expect(page.getByLabel('Gasto del mes')).toBeVisible();
  await expect(page.getByText(/La última copia de seguridad/)).toHaveCount(0);
});

test('saldar: anotar lo que os habéis pasado deja el saldo en paz', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await page.locator('label', { hasText: /^Saldo$/ }).click();
  const hero = page.getByRole('region', { name: 'Saldo entre los dos' });
  // Ana pagó 54,20 € y Bea 30,00 €: Bea le pasa 12,10 €.
  await expect(hero).toContainText(/Bea te pasa\s*12,10\s€/);
  await hero.getByRole('button', { name: /Ya nos lo hemos pasado/ }).click();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST settlements')?.body).toMatchObject({ amount_cents: 1210, from_user: BEA, to_user: ANA });
  await expect(hero).toContainText('Estáis en paz');
});

test('Inicio: el aviso para saldar anota el pago con «Ya está saldado»', async ({ page }) => {
  const tables = sampleData();
  // Bea debe 12,10 € de los gastos de muestra; con una cena de 90 € pagada por Ana ya son 57,10 €.
  tables.expenses.push({ ...tables.expenses[0], id: 'e-cena', amount_cents: 9000, note: 'Cena', category_id: 'c-ocio' });
  const fake = await openApp(page, { tables });
  const card = page.getByRole('region', { name: 'Toca saldar' });
  await expect(card).toContainText(/Bea te pasa\s*57,10\s€/);
  if (process.env.CAPTURAS) await card.screenshot({ path: `${process.env.CAPTURAS}/1-aviso-saldar.png` });
  await card.getByRole('button', { name: 'Ya está saldado' }).click();
  await page.getByRole('button', { name: 'Sí, ya está saldado' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST settlements')?.body).toMatchObject({ amount_cents: 5710, from_user: BEA, to_user: ANA });
  await expect(card).toBeHidden();
});

test('Presupuesto: el resumen del año se abre en pantallas', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await tabs(page).getByRole('button', { name: 'Presupuesto', exact: true }).click();
  const year = String(new Date().getFullYear());
  await page.getByRole('button', { name: 'Resúmenes' }).click();
  await page.getByRole('dialog', { name: 'Resúmenes' }).getByRole('button', { name: new RegExp(`^Resumen de ${year}`) }).click();
  const story = page.getByRole('dialog', { name: `Vuestro ${year}, en historia` });
  await expect(story.getByText(`Así va vuestro ${year}`)).toBeVisible();
  await story.getByRole('button', { name: 'Pausar' }).click();
  await page.keyboard.press('ArrowRight');
  await expect(story.getByText('Lleváis gastado')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(story).toBeHidden();
  expect(errors).toEqual([]);
});

test('presupuesto: poner un límite a una categoría', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Presupuesto', exact: true }).click();
  await page.getByRole('button', { name: /^Supermercado: .*sin presupuesto/ }).click();
  await page.getByLabel('Límite al mes').fill('300');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => fake.writes.find((w) => w.what.endsWith(' budgets'))?.body).toMatchObject({ amount_cents: 30000, category_id: 'c-super' });
  await expect(page.getByRole('button', { name: /^Supermercado: 54,20\s€ de 300,00\s€/ })).toBeVisible();
});

test('viajes: crear uno nuevo', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await page.getByRole('button', { name: /Viajes/ }).click();
  await page.getByRole('button', { name: /Nuevo viaje o evento/ }).click();
  await page.getByPlaceholder(/Roma, Boda/).fill('Roma');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST events')?.body).toMatchObject({ name: 'Roma' });
  await expect(page.getByText('Roma').first()).toBeVisible();
});

test('personal: un gasto propio no sale en los comunes', async ({ page }) => {
  const fake = await openApp(page);
  await openFromMenu(page, 'Personal');
  await page.getByRole('button', { name: 'Gasto', exact: true }).click();
  await page.getByLabel('Importe').fill('9,99');
  await page.getByLabel(/Concepto|Nota/).fill('Gimnasio');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST personal_entries')?.body).toMatchObject({ amount_cents: 999, kind: 'expense' });
  await expect(page.getByText('Gimnasio')).toBeVisible();
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await expect(page.getByText('Mercadona')).toBeVisible();
  await expect(page.getByText('Gimnasio')).toHaveCount(0);
});

test('compra: terminar la compra apunta el gasto', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Compra', exact: true }).click();
  await page.getByRole('button', { name: 'Marcar Leche como comprado' }).click();
  await page.getByRole('button', { name: /^Terminar/ }).first().click();
  await page.getByLabel('Total de la compra').fill('3,40');
  await page.getByRole('button', { name: 'Apuntar gasto y terminar' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST expenses')?.body).toMatchObject({ amount_cents: 340 });
});

test('sin conexión: el gasto se queda pendiente y se sube al volver', async ({ page }) => {
  const fake = await openApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana');
  fake.offline = true;
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  await page.getByLabel('Importe').fill('4,20');
  await page.getByLabel(/Concepto/).fill('Churros');
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await page.getByRole('button', { name: /^Sí, es de/ }).click();
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await expect(page.getByText('Churros')).toBeVisible();
  await expect(page.getByText(/sin subir|pendiente de subir/i).first()).toBeVisible();
  expect(fake.tables.expenses.some((e) => e.note === 'Churros')).toBe(false);

  fake.offline = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => fake.tables.expenses.some((e) => e.note === 'Churros'), { timeout: 10_000 }).toBe(true);
});

test('Ajustes: errores de la app, verlos, borrarlos y apuntar uno nuevo', async ({ page }) => {
  const fake = await openApp(page);
  await openFromMenu(page, 'Ajustes');
  await page.getByRole('button', { name: /Tus datos/ }).click();
  const errors = page.getByRole('region', { name: 'Errores de la app' });
  await expect(errors.getByText(/reading 'id'/)).toBeVisible();
  await expect(errors.getByText(/Bea · gastos · versión 3\.15\.0/)).toBeVisible();
  await errors.getByRole('button', { name: /reading 'id'/ }).click();
  await expect(errors.getByText('iPhone de Bea')).toBeVisible();

  await errors.getByRole('button', { name: 'Borrar la lista' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Borrar' }).click();
  await expect.poll(() => fake.writes.some((w) => w.what === 'DELETE app_errors')).toBe(true);
  await expect(errors.getByText(/Ningún error/)).toBeVisible();

  // Un fallo que nadie captura se apunta solo.
  await page.evaluate(() => setTimeout(() => { throw new Error('Fallo de prueba'); }));
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST app_errors')?.body).toMatchObject([{ message: 'Fallo de prueba', place: 'ajustes' }]);
});

test('Ajustes → Estado de la app: solo para quien la administra, con lo que falla', async ({ page }) => {
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3600 * 1000).toISOString();
  const health = {
    checked_at: hoursAgo(0), db_bytes: 16 * 1024 * 1024, migration: '0023', users: 2,
    jobs: [{ name: 'gastos-cada-manana', schedule: '0 8 * * *', active: true, last_status: 'succeeded', last_start: hoursAgo(3), last_message: '1 row' }],
    automation: { scheduled: true, last_run_at: hoursAgo(3), last_result: '1 gasto fijo y 0 fijos personales', last_notified_at: hoursAgo(3), external_backup_at: null, external_backup_note: null },
    backups: { last_at: hoursAgo(5), count: 20 },
    errors: { day: 1, week: 1, total: 1, last_at: hoursAgo(1), unnotified: 0 },
    push: [{ name: 'Ana', devices: 1 }, { name: 'Bea', devices: 0 }],
  };
  const fake = await openApp(page, { health });
  await openFromMenu(page, 'Ajustes');
  await page.getByRole('button', { name: /Estado de la app/ }).click();
  const panel = page.getByRole('region', { name: 'De un vistazo' });
  await expect(panel.getByText(/1 cosa falla y 2 para mirar/)).toBeVisible();
  await expect(panel.getByText(/faltan los secretos SUPABASE_DB_URL y BACKUP_PASSPHRASE/)).toBeVisible();
  await expect(panel.getByText(/Bea no tiene los avisos activados/)).toBeVisible();
  await expect(panel.getByText(/Funcionó hoy a las|Funcionó ayer a las/)).toBeVisible();
  await expect(panel.getByText(/16 MB de 500 MB/)).toBeVisible();
  // La prueba del aviso apunta un error, que el servidor avisa al momento.
  await panel.getByRole('button', { name: 'Probar el aviso de errores' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST app_errors')?.body).toMatchObject([{ message: /Prueba del aviso/, place: 'estado de la app' }]);
});

test('Ajustes → Estado de la app no sale a quien no administra', async ({ page }) => {
  await openApp(page);
  await openFromMenu(page, 'Ajustes');
  await expect(page.getByRole('button', { name: /Tus datos/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Estado de la app/ })).toHaveCount(0);
});

/** PDF sencillo con texto (como el ticket de la app de la tienda): cada fila, sus trozos en columnas. */
function ticketPdf(rows: string[][]): Buffer {
  const text = rows.flatMap((parts, row) => parts.map((p, i) => `BT /F1 10 Tf ${20 + i * 200} ${780 - row * 14} Td (${p}) Tj ET`)).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

const leclercTicket = () => ticketPdf([
  ['E.Leclerc'], ['Caja 005-0160 2026-10-27 18:43'], ['TOTAL', 'IVA'],
  ['LECHE ENTERA 1L', '0.89', '1'], ['ANACARDO TOST 0% SAL', '2.99', '2'],
  ['Total 2 Articulos', '3.88'], ['Tarjeta', '3.88'], ['IMPORTE:', '3,88 EUR'],
]);

test('compra: el ticket guarda el precio de lo de la lista y añade lo nuevo', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Compra', exact: true }).click();
  await page.getByRole('button', { name: 'Marcar Leche como comprado' }).click();
  await page.getByRole('button', { name: /^Terminar/ }).first().click();
  const pdf = leclercTicket();
  await page.locator('input[type=file][accept*="pdf"]').setInputFiles({ name: 'ticket.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.getByLabel('Total de la compra')).toHaveValue('3,88');
  await expect(page.getByLabel('Precio de Leche')).toHaveValue('0,89');
  await expect(page.getByLabel('Nombre de Anacardo tost 0% sal')).toHaveValue('Anacardo tost 0% sal');
  if (process.env.CAPTURAS) await page.locator('.stack-sm', { has: page.locator('.finish-prices') }).screenshot({ path: `${process.env.CAPTURAS}/1-terminar-compra.png` });
  await page.getByRole('button', { name: 'Apuntar gasto y terminar' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST shopping_items')?.body).toEqual([
    expect.objectContaining({ name: 'Anacardo tost 0% sal', price_cents: 299, status: 'bought', ticket_name: 'ANACARDO TOST 0% SAL' }),
  ]);
  await expect.poll(() => fake.writes.some((w) => w.what === 'PATCH shopping_items' && (w.body as { price_cents?: number })?.price_cents === 89)).toBe(true);
});

test('nuevo gasto: el ticket del súper guarda sus productos en la compra', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  await page.locator('input[type=file][accept*="pdf"]').setInputFiles({ name: 'ticket.pdf', mimeType: 'application/pdf', buffer: leclercTicket() });
  await expect(page.getByLabel('Importe')).toHaveValue('3,88');
  await expect(page.getByRole('checkbox', { name: 'Guardar los productos en la compra (2)' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Guardar Leche' })).toBeChecked();
  await expect(page.getByLabel('Nombre de Anacardo tost 0% sal')).toHaveValue('Anacardo tost 0% sal');
  if (process.env.CAPTURAS) await page.locator('.card', { hasText: 'Guardar los productos' }).screenshot({ path: `${process.env.CAPTURAS}/2-nuevo-gasto.png` });
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST shopping_items')?.body).toEqual([
    expect.objectContaining({ name: 'Anacardo tost 0% sal', price_cents: 299, status: 'bought' }),
  ]);
  await expect.poll(() => fake.writes.find((w) => w.what === 'PATCH shopping_items')?.body).toMatchObject({ status: 'bought', price_cents: 89 });
});

test('Inicio: un gasto apuntado dos veces se une en uno', async ({ page }) => {
  const tables = sampleData();
  const first = tables.expenses[0];
  tables.expenses.push({ ...first, id: 'e-dup', note: 'MERCADONA VALENCIA', paid_by: BEA, created_by: BEA });
  const fake = await openApp(page, { tables });
  const card = page.getByRole('region', { name: '¿Es el mismo gasto?' });
  await expect(card).toBeVisible();
  await expect(card.getByText(/Los dos habéis apuntado 54,20/)).toBeVisible();
  if (process.env.CAPTURAS) await card.screenshot({ path: `${process.env.CAPTURAS}/1-repetidos.png` });
  await card.getByRole('button', { name: 'Unir en uno' }).click();
  await expect(card).toBeHidden();
  await expect.poll(() => fake.writes.some((w) => w.what === 'DELETE expenses'), { timeout: 10_000 }).toBe(true);
});

test('Presupuesto: propone límites según los últimos 3 meses', async ({ page }) => {
  const tables = sampleData();
  const now = new Date();
  for (const [back, cents] of [[1, 31000], [2, 29500], [3, 33000]]) {
    const spent = new Date(now.getFullYear(), now.getMonth() - back, 10);
    const spent_on = `${spent.getFullYear()}-${String(spent.getMonth() + 1).padStart(2, '0')}-10`;
    tables.expenses.push({ ...tables.expenses[0], id: `e-old-${back}`, amount_cents: cents, spent_on, note: 'Súper' });
  }
  const fake = await openApp(page, { tables });
  await tabs(page).getByRole('button', { name: 'Presupuesto', exact: true }).click();
  await page.getByText(/límites? a vuestra medida/).locator('..').getByRole('button', { name: 'Ver' }).click();
  const card = page.getByRole('region', { name: 'Límites a vuestra medida' });
  await expect(card.getByText('Supermercado')).toBeVisible();
  await expect(card.getByText('310,00 €', { exact: true })).toBeVisible();
  if (process.env.CAPTURAS) await card.screenshot({ path: `${process.env.CAPTURAS}/2-limites.png` });
  await card.getByRole('button', { name: 'Poner' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST budgets')?.body).toEqual([
    expect.objectContaining({ category_id: 'c-super', amount_cents: 31000 }),
  ]);
});

test('Presupuesto: proponer un reto de pareja y verlo allí', async ({ page }) => {
  const fake = await openApp(page);
  // Inicio ya no enseña retos (3.33.0): van en Presupuesto.
  await expect(page.getByRole('region', { name: 'Retos de pareja' })).toHaveCount(0);
  await page.goto('/#presupuesto');
  await expect(page.getByRole('region', { name: 'Retos de pareja' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Proponer un reto' }).click();
  const sheet = page.getByRole('dialog', { name: 'Proponer un reto' });
  await expect(sheet.getByText('Una semana sin gastos de Ocio')).toBeVisible();
  if (process.env.CAPTURAS) await sheet.screenshot({ path: `${process.env.CAPTURAS}/1-proponer.png` });
  await sheet.getByRole('listitem').filter({ hasText: 'Una semana sin gastos de Ocio' }).getByRole('button', { name: 'Proponer' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST challenges')?.body).toMatchObject({ kind: 'without', category_id: 'c-ocio', title: 'Una semana sin gastos de Ocio' });
  await expect(page.getByRole('region', { name: 'Retos de pareja' }).getByText('Esperando a que Bea lo acepte')).toBeVisible();
});

test('Presupuesto: aceptar el reto que propone la pareja y ver cómo vais', async ({ page }) => {
  const tables = sampleData();
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  tables.challenges.push({
    id: 'reto-1', household_id: tables.households[0].id, kind: 'cap', title: 'Este mes, Supermercado por debajo de 300,00 €', category_id: 'c-super',
    keyword: null, goal_id: null, amount_cents: 30000, starts_on: iso(first), ends_on: iso(last), proposed_by: BEA, accepted_at: null, created_at: now.toISOString(),
  });
  const fake = await openApp(page, { tables });
  await tabs(page).getByRole('button', { name: 'Presupuesto', exact: true }).click();
  const card = page.getByRole('region', { name: 'Retos de pareja' });
  await expect(card.getByText('Bea te propone un reto')).toBeVisible();
  await card.getByRole('button', { name: 'Aceptar' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'PATCH challenges')?.body).toMatchObject({ accepted_at: expect.any(String) });
  await expect(card.getByText(/Lleváis 54,20\s€ de 300,00\s€/)).toBeVisible();
  await expect(card.getByRole('progressbar', { name: 'Límite del reto usado' })).toBeVisible();
  if (process.env.CAPTURAS) {
    await expect(page.getByText(/Reto aceptado/)).toBeHidden({ timeout: 10_000 });
    await card.screenshot({ path: `${process.env.CAPTURAS}/2-en-marcha.png` });
  }
});

test('personal: el coach pone nota, calcula el colchón y compara con tu mes normal', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(new Date('2026-10-20T10:00:00'));
  const tables = sampleData();
  let n = 0;
  const entry = (kind: string, amount_cents: number, entry_on: string, category: string) => ({
    id: `p-${++n}`, user_id: ANA, kind, amount_cents, entry_on, category, note: null, recurring_id: null, created_at: '2026-01-01T00:00:00Z',
  });
  for (const m of ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09']) {
    tables.personal_entries.push(entry('income', 200000, `${m}-01`, 'Nómina'), entry('expense', 120000, `${m}-10`, 'Supermercado'));
  }
  tables.personal_entries.push(entry('income', 200000, '2026-10-01', 'Nómina'), entry('expense', 60000, '2026-10-05', 'Supermercado'), entry('expense', 25000, '2026-10-12', 'Comida fuera'));
  tables.personal_budgets.push({ user_id: ANA, category: 'Comida fuera', amount_cents: 15000, updated_at: '2026-01-01T00:00:00Z' });
  await openApp(page, { tables });
  await openFromMenu(page, 'Personal');

  // Sale plegado en una línea con la nota; al tocarlo se abre.
  await page.getByRole('button', { name: /Tu coach/ }).click();
  await expect(page.getByRole('heading', { name: 'Tu coach' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Nota del mes: \d+ de 100/ })).toBeVisible();
  await expect(page.getByText(/Te has pasado 100,00\s€ en Comida fuera/)).toBeVisible();
  // 5 meses × 800 € que sobraron = 4.000 €; gastas 1.200 € al mes → 3,3 meses.
  await expect(page.getByText('3,3 meses').first()).toBeVisible();
  await expect(page.getByText('Comparado con tu mes normal')).toBeVisible();
  await page.getByRole('heading', { name: 'Tu coach' }).scrollIntoViewIfNeeded();
  await page.getByRole('region', { name: 'Tu coach' }).screenshot({ path: 'test-results/coach.png' });
  expect(errors).toEqual([]);
});

test('Gastos → Calendario: el mes día a día y los gastos del día que se toca', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await page.locator('label', { hasText: /^Calendario$/ }).click();
  await expect(page).toHaveURL(/#calendario/);
  const calendar = page.getByRole('region', { name: 'Calendario de gastos' });
  await expect(calendar).toBeVisible();
  await calendar.getByRole('button', { name: /54,20\s€ en 1 gasto/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Mercadona' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Deseos: apuntar un capricho, votar y que salga el elegido', async ({ page }) => {
  const errors = watchErrors(page);
  const tables = sampleData();
  tables.wishes.push({ id: 'w-1', household_id: tables.households[0].id, kind: 'treat', name: 'Tarde de spa', price_cents: 9000, note: null, created_by: BEA, done_at: null, goal_id: null, created_at: '2026-11-01T10:00:00Z' });
  tables.wish_votes.push({ wish_id: 'w-1', household_id: tables.households[0].id, user_id: BEA, score: 3, updated_at: '2026-11-01T10:00:00Z' });
  // Uno que ya tiene tu voto (y Bea pasa, así que no es el elegido), para cambiarlo.
  tables.wishes.push({ id: 'w-2', household_id: tables.households[0].id, kind: 'treat', name: 'Karaoke', price_cents: null, note: null, created_by: ANA, done_at: null, goal_id: null, created_at: '2026-11-02T10:00:00Z' });
  tables.wish_votes.push({ wish_id: 'w-2', household_id: tables.households[0].id, user_id: ANA, score: 1, updated_at: '2026-11-02T10:00:00Z' });
  tables.wish_votes.push({ wish_id: 'w-2', household_id: tables.households[0].id, user_id: BEA, score: 0, updated_at: '2026-11-02T10:00:00Z' });
  const fake = await openApp(page, { tables });

  // Desde la 3.26.0 los caprichos ya no salen en Inicio: se llega por Presupuesto → Deseos.
  await expect(page.getByRole('button', { name: /Caprichos/ })).toHaveCount(0);
  await page.goto('/#deseos');
  await expect(page.getByText('Falta tu voto')).toBeVisible();
  await page.getByRole('group', { name: /Tarde de spa/ }).getByRole('button', { name: '¡Me apetece muchísimo!' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST wish_votes')?.body).toMatchObject({ wish_id: 'w-1', user_id: ANA, score: 3 });
  const chosen = page.getByRole('region', { name: 'El capricho elegido' });
  await expect(chosen).toContainText('Tarde de spa');
  // Cambiar el voto solo toca la nota y la hora: la base de datos no deja reescribir el deseo
  // ni la persona, y por eso el upsert de antes daba «sin permiso» (3.35.1).
  await page.getByRole('group', { name: /Karaoke/ }).getByRole('button', { name: 'Me apetece mucho', exact: true }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'PATCH wish_votes')?.body).toEqual({ score: 2, updated_at: expect.any(String) });
  expect(fake.tables.wish_votes.find((v) => v.wish_id === 'w-2' && v.user_id === ANA)?.score).toBe(2);

  await page.getByRole('button', { name: 'Añadir capricho' }).click();
  const sheet = page.getByRole('dialog', { name: 'Añadir capricho' });
  await sheet.getByLabel('¿Qué os apetece?').fill('Cena en el japonés');
  await sheet.getByLabel(/Precio/).fill('60');
  await sheet.getByRole('button', { name: 'Guardar' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST wishes')?.body).toMatchObject({ kind: 'treat', name: 'Cena en el japonés', price_cents: 6000 });
  await expect(page.getByText('Cena en el japonés')).toBeVisible();

  await chosen.getByRole('button', { name: 'Ya nos lo dimos' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'PATCH wishes')?.body).toMatchObject({ done_at: expect.any(String) });
  expect(errors).toEqual([]);
});

test('Presupuesto: descargar el resumen del mes en PDF', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await tabs(page).getByRole('button', { name: 'Presupuesto', exact: true }).click();
  await page.getByRole('button', { name: 'Resúmenes' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Resumen en PDF' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^resumen-\d{4}-\d{2}\.pdf$/);
  const chunks: Buffer[] = [];
  for await (const c of (await download.createReadStream())!) chunks.push(c as Buffer);
  expect(Buffer.concat(chunks).subarray(0, 5).toString()).toBe('%PDF-');
  await expect(page.getByText('Resumen en PDF listo')).toBeVisible();
  // También desde Ajustes → Tus datos, eligiendo el mes.
  await page.goto('/#ajustes');
  await page.getByRole('button', { name: /Tus datos/ }).click();
  await expect(page.getByLabel('Mes del resumen')).toBeVisible();
  if (process.env.CAPTURAS) await page.locator('.report-picker').screenshot({ path: `${process.env.CAPTURAS}/3-ajustes-pdf.png` });
  expect(errors).toEqual([]);
});

test('Presupuesto: la previsión dice de dónde sale y si hay pocos datos', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(new Date('2026-10-20T10:00:00'));
  const tables = sampleData();
  const base = tables.expenses[0];
  tables.expenses = [3, 5, 8, 11, 14, 17].map((d, i) => ({ ...base, id: `e-v${i}`, amount_cents: 3000 + i * 250, spent_on: `2026-10-${String(d).padStart(2, '0')}`, note: 'Súper' }));
  tables.expenses.push({ ...base, id: 'e-alq', amount_cents: 70000, spent_on: '2026-10-01', note: 'Alquiler', recurring_id: 'r-1' });
  await openApp(page, { tables });
  await expect(page.locator('.forecast')).toHaveCount(0); // ya no está en Inicio (3.33.0)
  await tabs(page).getByRole('button', { name: 'Presupuesto', exact: true }).click();
  const forecast = page.locator('.forecast');
  await expect(forecast).toContainText('A este ritmo acabaréis el mes');
  await expect(forecast.getByText('Bastante fiable')).toBeVisible();
  await forecast.getByRole('button', { name: '¿De dónde sale?' }).click();
  await expect(forecast).toContainText('en 6 gastos durante 20 días');
  await expect(forecast).toContainText('Fijos ya apuntados');
  await expect(forecast).toContainText('Qué supone');
  if (process.env.CAPTURAS) await page.locator('.forecast').screenshot({ path: `${process.env.CAPTURAS}/4-prevision.png` });
  expect(errors).toEqual([]);
});

test('Personal: la tendencia explica con qué meses se calcula', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setFixedTime(new Date('2026-10-20T10:00:00'));
  const tables = sampleData();
  let n = 0;
  const entry = (kind: string, amount_cents: number, entry_on: string, category: string) => ({
    id: `p-${++n}`, user_id: ANA, kind, amount_cents, entry_on, category, note: null, recurring_id: null, created_at: '2026-01-01T00:00:00Z',
  });
  for (const [m, cents] of [['2026-07', 110000], ['2026-08', 125000], ['2026-09', 118000]] as const) {
    tables.personal_entries.push(entry('income', 200000, `${m}-01`, 'Nómina'), entry('expense', cents, `${m}-10`, 'Supermercado'));
  }
  await openApp(page, { tables });
  await openFromMenu(page, 'Personal');
  const trend = page.getByRole('region', { name: 'Tendencia' });
  await expect(trend.getByText('Pocos datos todavía')).toBeVisible();
  await trend.getByRole('button', { name: '¿De dónde sale?' }).click();
  await expect(trend).toContainText('Tus 3 últimos meses completos, de julio de 2026 a septiembre de 2026');
  await expect(trend).toContainText('Solo hay 3 meses completos');
  if (process.env.CAPTURAS) await trend.screenshot({ path: `${process.env.CAPTURAS}/5-tendencia-personal.png` });
  expect(errors).toEqual([]);
});

test('nuevo gasto: lo dudoso del ticket sale en amarillo hasta tocarlo', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  // Sin fecha y con un total que no cuadra con los productos.
  const pdf = ticketPdf([
    ['E.Leclerc'], ['TOTAL', 'IVA'],
    ['LECHE ENTERA 1L', '0.89', '1'], ['ANACARDO TOST 0% SAL', '2.99', '2'], ['JAMON SERRANO', '7.50', '2'],
    ['Total 3 Articulos', '12.88'], ['Tarjeta', '12.88'],
  ]);
  await page.locator('input[type=file][accept*="pdf"]').setInputFiles({ name: 'ticket.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.getByLabel('Importe')).toHaveValue('12,88');
  await expect(page.getByText(/conviene mirar/)).toBeVisible();
  const totalDoubt = page.getByText(/Los productos suman 11,38\s€ y el total leído es 12,88\s€/);
  await expect(totalDoubt).toBeVisible();
  await expect(page.getByText(/No he leído la fecha/)).toBeVisible();
  await expect(page.locator('.ticket-item.doubtful')).toHaveCount(1);
  await expect(page.locator('.ticket-item.doubtful')).toContainText('Precio muy alto');
  if (process.env.CAPTURAS) await page.locator('.sheet-body, [role=dialog]').first().screenshot({ path: `${process.env.CAPTURAS}/2-ticket-dudoso.png` });
  await page.getByLabel('Importe').fill('11,38');
  await expect(totalDoubt).toBeHidden();
  expect(errors).toEqual([]);
});

test('editar a la vez: si la pareja cambia el gasto, se avisa y se elige', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await page.getByText('Mercadona').click();
  await expect(page.getByRole('heading', { name: 'Editar gasto' })).toBeVisible();

  // Mientras tanto, Bea lo cambia desde su móvil.
  const row = fake.tables.expenses.find((e) => e.id === 'e-1')!;
  const before = { ...row };
  Object.assign(row, { amount_cents: 6000, updated_at: new Date(Date.now() + 1000).toISOString() });
  fake.tables.expense_changes.unshift({ id: 3, household_id: before.household_id, expense_id: 'e-1', action: 'update', changed_by: BEA,
    changed_at: new Date().toISOString(), old_row: before, new_row: { ...row } });

  await page.getByLabel('Importe').fill('55');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('heading', { name: 'Bea ha cambiado este gasto' })).toBeVisible();
  await expect(dialog.getByText(/Importe: 54,20\s€ → 60,00\s€/)).toBeVisible();
  expect(row.amount_cents).toBe(6000); // no se ha pisado
  await dialog.getByRole('button', { name: 'Ver lo suyo' }).click();
  await expect(page.getByLabel('Importe')).toHaveValue('60,00');

  // Ahora sí se guarda: ya parte de lo de Bea.
  await page.getByLabel('Importe').fill('61');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Gasto actualizado')).toBeVisible();
  expect(row.amount_cents).toBe(6100);
});

test('editar a la vez: si la pareja lo borra, se puede volver a apuntar', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await page.getByText('Mercadona').click();
  await expect(page.getByRole('heading', { name: 'Editar gasto' })).toBeVisible();

  fake.tables.expenses = fake.tables.expenses.filter((e) => e.id !== 'e-1');
  fake.tables.expense_changes.unshift({ id: 3, household_id: 'x', expense_id: 'e-1', action: 'delete', changed_by: BEA,
    changed_at: new Date().toISOString(), old_row: null, new_row: null });

  await page.getByLabel(/Concepto/).fill('Mercadona grande');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('heading', { name: 'Bea ha borrado este gasto' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Volver a apuntarlo' }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST expenses')?.body).toMatchObject({ id: 'e-1', note: 'Mercadona grande', amount_cents: 5420 });
  await expect(page.getByText('Gasto actualizado')).toBeVisible();
});

test('Gastos → Mapa: los sitios donde más gastáis', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await page.locator('label', { hasText: /^Mapa$/ }).click();
  await expect(page).toHaveURL(/#mapa/);
  await expect(page.getByRole('region', { name: 'Mapa de vuestros gastos' })).toBeVisible();
  await expect(page.locator('.leaflet-interactive')).toHaveCount(2);
  const places = page.getByRole('list', { name: 'Sitios donde más gastáis' });
  await expect(places.getByRole('listitem')).toHaveCount(2);
  await expect(places.getByRole('listitem').first()).toContainText('Mercadona');
  await page.locator('label', { hasText: /^Todo$/ }).click();
  await expect(places.getByRole('listitem')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('nuevo gasto: guarda dónde estabais si el móvil da permiso', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 40.416775, longitude: -3.70379 });
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  await page.getByLabel('Importe').fill('3,20');
  await page.getByLabel(/Concepto/).fill('Café');
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await page.getByRole('button', { name: /^Sí, es de/ }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST expenses')?.body).toMatchObject({ note: 'Café', lat: 40.4168, lng: -3.7038 });
});

test('nuevo gasto: sin permiso de ubicación se guarda igual, sin sitio', async ({ page }) => {
  const fake = await openApp(page);
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  await page.getByLabel('Importe').fill('3,20');
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await page.getByRole('button', { name: /^Sí, es de/ }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST expenses')?.body).toBeTruthy();
  expect(fake.writes.find((w) => w.what === 'POST expenses')?.body).not.toHaveProperty('lat');
});

test('rapidez: con la copia del móvil, Inicio se abre aunque Supabase no conteste', async ({ page }) => {
  await openApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana');
  await expect(page.getByText('Mercadona').first()).toBeVisible();
  // Ahora Supabase se queda colgado (cobertura malísima): las lecturas nunca llegan.
  await page.route('https://example.supabase.co/rest/v1/**', () => {});
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana');
  await expect(page.getByText('Mercadona').first()).toBeVisible();
});

test('rapidez: volver a la app enseguida no lo vuelve a cargar todo', async ({ page }) => {
  await openApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana');
  await page.waitForTimeout(500);
  const reads: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.pathname.startsWith('/rest/v1/')) reads.push(url.pathname.replace('/rest/v1/', ''));
  });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(1000);
  // Solo se miran los pagos con Apple Pay pendientes y la lista de la compra (una consulta cada uno).
  expect(reads.sort()).toEqual(['pending_payments', 'shopping_items']);
});

test('rapidez: el gasto nuevo sale en la lista al guardar, sin recargarlo todo', async ({ page }) => {
  const fake = await openApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana');
  await page.waitForTimeout(500);
  const reads: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.pathname.startsWith('/rest/v1/') && r.method() === 'GET') reads.push(url.pathname.replace('/rest/v1/', ''));
  });
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  await page.getByLabel('Importe').fill('7,50');
  await page.getByLabel(/Concepto/).fill('Panadería');
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await expect(page.getByText('Panadería').first()).toBeVisible();
  expect(fake.tables.expenses.some((e) => e.note === 'Panadería')).toBe(true);
  await page.waitForTimeout(1000);
  expect(reads).toEqual(['expenses']);
});

test('Ajustes → Lo que usáis: apagar el mapa quita su pestaña, y se vuelve a encender', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await expect(page.locator('label', { hasText: /^Mapa$/ })).toBeVisible();
  await openFromMenu(page, 'Ajustes');
  await page.getByRole('button', { name: /Lo que usáis/ }).click();
  await page.getByRole('switch', { name: 'Mapa' }).uncheck();
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await expect(page.locator('label', { hasText: /^Calendario$/ })).toBeVisible();
  await expect(page.locator('label', { hasText: /^Mapa$/ })).toHaveCount(0);
  // Se recuerda al volver a abrir la app.
  await page.reload();
  await expect(page.locator('label', { hasText: /^Calendario$/ })).toBeVisible();
  await expect(page.locator('label', { hasText: /^Mapa$/ })).toHaveCount(0);
  await openFromMenu(page, 'Ajustes');
  await page.getByRole('button', { name: /Lo que usáis/ }).click();
  await page.getByRole('switch', { name: 'Mapa' }).check();
  await tabs(page).getByRole('button', { name: 'Gastos', exact: true }).click();
  await expect(page.locator('label', { hasText: /^Mapa$/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Inicio: lo que parece un gasto fijo sale en una línea y se abre al tocarlo', async ({ page }) => {
  const tables = sampleData();
  const now = new Date();
  // El día 1 de este mes y de los dos anteriores: con el día 5 de los tres meses anteriores, a
  // final de mes el último quedaba a más de 45 días y la prueba fallaba según la fecha.
  for (const back of [0, 1, 2]) {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const spent_on = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    tables.expenses.push({ ...tables.expenses[0], id: `e-alq-${back}`, amount_cents: 90000, spent_on, note: 'Alquiler', category_id: 'c-casa' });
  }
  await openApp(page, { tables });
  const line = page.locator('.notice', { hasText: 'Alquiler parece un gasto fijo' });
  await expect(line).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Esto parece un gasto fijo' })).toHaveCount(0);
  await line.getByRole('button', { name: 'Revisar' }).click();
  await expect(page.getByRole('heading', { name: 'Esto parece un gasto fijo' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hacer fijo' })).toBeVisible();
});

test('nuevo gasto: se puede marcar como extraordinario y sale en la lista', async ({ page }) => {
  const fake = await openApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana');
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  await page.getByLabel('Importe').fill('1200');
  await page.getByLabel(/Concepto/).fill('Mudanza');
  await page.getByRole('button', { name: /Reparto y más/ }).click();
  await page.getByLabel('Gasto extraordinario').check();
  await expect(page.getByText(/no en medias, previsiones ni límites propuestos/)).toBeVisible();
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await expect.poll(() => fake.tables.expenses.find((e) => e.note === 'Mudanza')?.extraordinary).toBe(true);
  await expect(page.getByText('Extraordinario').first()).toBeVisible();
});

test('nuevo gasto: si se queda en la categoría por defecto sin parecer de ella, pregunta al guardar', async ({ page }) => {
  const fake = await openApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana');
  await tabs(page).getByRole('button', { name: 'Añadir gasto' }).click();
  await page.getByLabel('Importe').fill('35');
  await page.getByLabel(/Concepto/).fill('Pili');
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await expect(page.getByText(/¿Seguro que es de/)).toBeVisible();
  expect(fake.writes.some((w) => w.what === 'POST expenses')).toBe(false);
  await page.getByRole('button', { name: 'Ocio', exact: true }).click();
  await expect.poll(() => fake.writes.find((w) => w.what === 'POST expenses')?.body).toMatchObject({ note: 'Pili', category_id: 'c-ocio' });
});
