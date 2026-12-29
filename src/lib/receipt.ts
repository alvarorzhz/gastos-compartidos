import { normalize } from './search';

export interface ReceiptGuess {
  amountCents: number | null;
  date: string | null; // YYYY-MM-DD
  merchant: string | null;
  /** Nombre de categoría sugerido (de las que se crean por defecto), si se reconoce la tienda. */
  categoryName: string | null;
  /** Productos leídos del ticket, en orden. Los descuentos y devoluciones van en negativo. */
  lines: ReceiptLine[];
  /** La suma de los productos da el total: la lectura es de fiar. */
  linesMatchTotal: boolean;
  /** De dónde sale el total: 3 lo confirman dos sitios, 2 la línea del total, 1 el pago, 0 el importe mayor. */
  totalCertainty: number;
}

export interface ReceiptLine {
  /** Nombre tal y como sale en el ticket, limpio de cantidades y basura de la lectura. */
  name: string;
  /** Importe de la línea (cantidad × precio). */
  cents: number;
  quantity: number;
  /** La cantidad por el precio por unidad no da el importe de la línea: algo está mal leído. */
  priceMismatch?: true;
  /** Se cambió una cifra que la lectura suele confundir (un 7 leído como 1…) para que cuadre con el total. */
  corrected?: true;
}

// Tiendas habituales y la categoría por defecto que les corresponde.
// El CIF sale en todos los tickets y se lee mejor que el logotipo (solo se miran sus dígitos).
const MERCHANTS: { match: RegExp; name: string; category: string }[] = [
  { match: /mercadona|6103834/, name: 'Mercadona', category: 'Supermercado' },
  { match: /hiper\s?dino|dinosol|1742565/, name: 'HiperDino', category: 'Supermercado' },
  { match: /super\s?dino/, name: 'SuperDino', category: 'Supermercado' },
  { match: /\bspar\b/, name: 'Spar', category: 'Supermercado' },
  { match: /carrefour/, name: 'Carrefour', category: 'Supermercado' },
  { match: /\blidl\b/, name: 'Lidl', category: 'Supermercado' },
  { match: /\baldi\b/, name: 'Aldi', category: 'Supermercado' },
  { match: /alcampo|8581882/, name: 'Alcampo', category: 'Supermercado' },
  { match: /eroski/, name: 'Eroski', category: 'Supermercado' },
  { match: /consum\b/, name: 'Consum', category: 'Supermercado' },
  { match: /hipercor/, name: 'Hipercor', category: 'Supermercado' },
  { match: /\bbonpreu\b/, name: 'Bonpreu', category: 'Supermercado' },
  // Los de la app de Dia solo dicen «Productos vendidos por Dia» y «Total venta Dia».
  { match: /\bdia\b.*(retail|distribucion|%)|supermercados dia|\bdia s\.?a|vendidos por dia|total venta dia|ref\.?\s?dia\b/, name: 'Dia', category: 'Supermercado' },
  { match: /ahorramas/, name: 'Ahorramás', category: 'Supermercado' },
  // La lectura confunde la "l" de Leclerc con i, t o 1 ("E.Lecierc", "Leciterc"). Detrás no puede
  // seguir otra letra: "electrónica" o "electrodomésticos" no son Leclerc.
  { match: /e\s?\.?\s?le[cg][il1t]{1,2}e?r[ceo](?![a-z])|eleclerc|carbadis/, name: 'E.Leclerc', category: 'Supermercado' },
  { match: /el corte ingles/, name: 'El Corte Inglés', category: 'Otros' },
  { match: /\bikea\b/, name: 'IKEA', category: 'Casa' },
  { match: /leroy merlin/, name: 'Leroy Merlin', category: 'Casa' },
  { match: /\brepsol\b/, name: 'Repsol', category: 'Transporte' },
  { match: /\bcepsa\b|moeve/, name: 'Cepsa', category: 'Transporte' },
  { match: /\bgalp\b/, name: 'Galp', category: 'Transporte' },
  { match: /\bshell\b/, name: 'Shell', category: 'Transporte' },
  { match: /\bbp\b.*(oil|estacion)|estacion de servicio|gasolinera/, name: 'Gasolinera', category: 'Transporte' },
  { match: /farmacia/, name: 'Farmacia', category: 'Salud' },
];

const GENERIC_CATEGORY: { match: RegExp; category: string }[] = [
  { match: /restaurante|cafeteria|\bbar\b|taberna|pizzeria|burger|mesa \d|comensales|camarero/, category: 'Restaurantes' },
  { match: /farmacia|parafarmacia/, category: 'Salud' },
  { match: /gasoleo|gasolina|diesel|sin plomo|surtidor/, category: 'Transporte' },
];

// Un importe con dos decimales: 12,34 · 1.234,56 · 12.34. No vale un trozo de fecha u hora
// (16.10.2026, 16-10.20…): ni pegado detrás de un número con separador ni seguido de otro.
const AMOUNT = /(?<![\d.,/:-])(\d{1,3}(?:[.\s]\d{3})*|\d+)[,.](\d{2})(?![\d]|[.,/:-]\d)/g;

function amountsIn(line: string): number[] {
  const out: number[] = [];
  for (const m of line.matchAll(AMOUNT)) {
    const euros = Number(m[1].replace(/[.\s]/g, ''));
    out.push(euros * 100 + Number(m[2]));
  }
  return out.filter((c) => c > 0 && c <= 100000000);
}

const SKIP = /subtotal|sub total|base imp|\biva\b|cuota|entregado|efectivo|\bcambio\b|devol|ahorro|descuento|puntos|promocion/;
const STRONG = /total\s*(a\s*pagar|compra|ticket|eur|€|\(?e\)?)?|importe\s*total|a\s*pagar|total\s*\(?eur|\btot\b/;
const PAYMENT = /tarjeta|visa|mastercard|importe|\beur\b|contactless/;
/** Cabecera de columnas ("TOTAL IVA", "Descripción P. Unit Importe"): no es el total. */
const COLUMNS = /^(?:(?:total|iva|importe|precio|descripcion|articulo|cant|uds?|eur|€|p\.?\s?unit)\s*){2,}$/;
/** Fila del desglose del IVA: el tipo ("10%", "A 4%") y detrás base, cuota y a veces el total. */
const VAT_ROW = /^(?:[a-z]\s+)?\d{1,2}(?:[,.]\d{1,2})?\s*%\s*[\d.,€\s]+$/;
/** "Total 36 Articulos": cierra la lista de productos. */
const ITEM_COUNT = /total\s*:?\s*\d+\s*art|total\s*art[a-z]*\s*:?\s*\d/;
/** Títulos de sección (">> LIQUIDOS", "» FRUTERIA"): no son productos. */
const SECTION = /^(?:\S{1,3}\s+)?(?:[>»]\s*[>»]|»)/;
/** "6 X 1.97€" en la línea de cantidad. La X a veces se lee como %, "ex" o un 4 pegado ("12 40.30€"). */
const QTY = /(\d{1,3})\s*(?:[xX×*%]|e?x|4(?=\d[.,]))\s*\d+[.,]\d/;
/** Línea de cantidad debajo del nombre (con alguna mancha del margen delante). */
const QTY_LINE = new RegExp(`^(?:\\S{1,2}\\s+)?${QTY.source}`);

/**
 * Busca el total del ticket. Lo dice en varios sitios (la línea del total, el pago con tarjeta,
 * "Importe: …") y la suma de los productos debe dar lo mismo: como la lectura de una foto falla
 * a veces en algún número, gana el importe que más veces coincide.
 */
function findTotal(lines: string[], itemsSum: number | null, itemCount = 0): { cents: number | null; certainty: number } {
  const norm = lines.map(normalize);
  const strong: number[] = [];
  const payment: number[] = [];
  // Desglose del IVA ("10% 8,00 0,80 8,80"): base + cuota de cada tipo suman el total.
  let vatSum = 0;
  let vatRows = 0;
  let vatBroken = false;
  for (let i = 0; i < lines.length; i++) {
    if (VAT_ROW.test(norm[i])) {
      const a = amountsIn(lines[i]);
      if (a.length >= 2) {
        vatSum += a.length >= 3 && a[0] + a[1] === a[2] ? a[2] : a[0] + a[1];
        vatRows++;
      } else if (letters(lines[i].replace(/^\s*[a-z]\s/i, '')) === 0) vatBroken = true; // una fila mal leída: la suma no vale
      continue;
    }
    if (SKIP.test(norm[i]) && !/tarjeta|importe:/.test(norm[i])) continue;
    if (COLUMNS.test(norm[i])) continue;
    // Leclerc: "Total 36 Articulos", una raya y el importe solo en la línea de abajo.
    if (ITEM_COUNT.test(norm[i])) {
      const here = amountsIn(lines[i].replace(/^.*?art[a-z]*\s*:?\s*\d*/i, ''));
      const next = lines.slice(i + 1, i + 3).find((l) => /\d/.test(l));
      if (here.length) strong.push(here[here.length - 1]);
      else if (next && /^[\d\s.,€e]+$/i.test(next) && amountsIn(next).length) strong.push(amountsIn(next).pop()!);
      continue;
    }
    if (STRONG.test(norm[i]) && !/articulos|art\. vendidos|promociones/.test(norm[i])) {
      const here = amountsIn(lines[i]);
      // A veces el importe está en la línea siguiente.
      const value = here.length ? here[here.length - 1] : (lines[i + 1] ? amountsIn(lines[i + 1]).pop() : undefined);
      if (value != null) strong.push(value);
    } else if (PAYMENT.test(norm[i])) {
      const here = amountsIn(lines[i]);
      if (here.length) payment.push(here[here.length - 1]);
    }
  }
  // Con varios productos leídos, un «total» que no llega ni a la mitad de lo que suman es un
  // importe al que la lectura le comió cifras (el TOTAL en letra doble: «53,10» → «3,10»).
  if (itemsSum != null && itemCount >= 3) {
    const tooSmall = (v: number) => v < itemsSum / 2;
    for (const list of [strong, payment]) for (let i = list.length - 1; i >= 0; i--) if (tooSmall(list[i])) list.splice(i, 1);
  }
  const votes = new Map<number, number>();
  const vote = (v: number, w: number) => votes.set(v, (votes.get(v) ?? 0) + w);
  strong.forEach((v) => vote(v, 3));
  payment.forEach((v) => vote(v, 2));
  if (itemsSum != null && itemsSum > 0) vote(itemsSum, 2);
  if (vatRows && !vatBroken) vote(vatSum, 2);
  const agreed = [...votes.entries()].filter(([v]) => strong.includes(v) || payment.includes(v));
  // Coinciden dos fuentes distintas: casi seguro que es el total.
  const confirmed = agreed.filter(([v, w]) => w >= 4 || (v === itemsSum && w > 2)).sort((a, b) => b[1] - a[1]);
  if (confirmed.length) return { cents: confirmed[0][0], certainty: 3 };
  if (strong.length) return { cents: strong[0], certainty: 2 };
  if (payment.length) return { cents: payment[0], certainty: 1 };
  const all = lines.filter((_, i) => !SKIP.test(norm[i])).flatMap(amountsIn);
  return { cents: all.length ? Math.max(...all) : null, certainty: 0 };
}

// Líneas que no son productos aunque lleven un importe.
const NOT_ITEM = /total|tarjeta|bancaria|efectivo|\bcambio\b|entregado|cupon|\biva\b|base|cuota|subtotal|importe|telefono|tel[eé]f|c\.?i\.?f|n\.?i\.?f|factura|fecha|hora|operacion|documento|articulos|vendidos|saldo|puntos|visa|mastercard|contactless|aut\b|\barc\b|\baid\b|promocion|ahorro|cuenta|tarj\b|eur\b|pago/;
const HEADER = /articulo|descripcion|p\.?\s?unit|importe|\bimp\.|\bcant\b|\buds?\b/;

/** Letras de verdad en una línea (no cuenta los números ni la basura de la lectura). */
const letters = (s: string) => s.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ]/g, '').length;

/**
 * Importes al final de una línea de producto. Además de lo normal, entiende ",12" (sin el cero)
 * y la letra del IVA pegada detrás que la lectura confunde con un 8 ("1,09 B" → "1,098").
 */
function lineAmounts(line: string): { amounts: number[]; negative: boolean; rest: string } {
  // Lo que la lectura añade detrás del último importe (manchas, "E -", "NN") no cuenta.
  // También la columna del IVA (Leclerc: "2.21 1"), que a veces sale pegada ("11.824").
  // El punto del último importe leído como dos puntos ("10:14").
  let l = line.replace(/(\d):(\d{2}[AB\d]?(?:\s+\S{1,3})*\s*)$/, '$1.$2').replace(/(\d[,.]\d{2}[AB\d]?)(?:\s+\S{1,3}|\s*[^\w\s]+)+\s*$/, '$1').replace(/\s+[AB]\s*$/, '').replace(/(\d[,.]\d{2})[\dB]\s*$/, '$1').replace(/(^|\s)[,.](\d{2})\s*$/, '$10,$2');
  const negative = /-\s*\d+[,.]\d{2}\s*$/.test(l);
  // El signo pegado ("-9,59") no deja ver el importe: se quita, ya se sabe que es negativo.
  if (negative) l = l.replace(/-\s*(?=\d+[,.]\d{2}\s*$)/, ' ');
  const amounts = amountsIn(l);
  // Lo que queda antes del primer importe es el nombre.
  const first = l.search(/\d+[,.]\d{2}(?!\d)/);
  if (first >= 0) l = l.slice(0, first);
  return { amounts, negative, rest: l };
}

/** Quita la cantidad del principio, los restos de la lectura y espacios de sobra. */
function cleanName(raw: string, leadingQty = false): { name: string; quantity: number } {
  let s = raw.replace(/[|_—–=“”"'`´~^*¡!¿?<>{}[\]\\»«]+/g, ' ').replace(/\s+/g, ' ').trim();
  // Restos de la lectura delante del nombre: signos y "palabras" de una o dos letras ("A", "DL").
  s = s.replace(/^(?:[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9]+|[A-Za-zÁÉÍÓÚÑáéíóúñ]{1,2}[.,:]?\s+(?=\S))+/, '');
  // Los tickets van en mayúsculas: una "palabra" con minúsculas en medio es una mancha mal leída.
  const caps = s.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length;
  if (caps >= 4 && caps / Math.max(1, letters(s)) >= 0.8) {
    s = s.split(' ').filter((w) => !/[a-záéíóúñ]/.test(w) || /^\d/.test(w)).join(' ');
  }
  // Desde una mancha (". -") hasta el final, si solo quedan trocitos sueltos, es basura.
  s = s.replace(/\s+[^\sA-Za-z0-9ÁÉÍÓÚÑ%€]+(?:\s+(?:\S{1,2}|[^\sA-Za-z0-9]+))*$/, '');
  // Códigos de oferta pegados al final ("CALDO CASERO POLLO 4T54", "GNOCCHI CON POLLO BD24").
  s = s.replace(/\s+(?:\d[A-Z]\d{2}|BD\d{2})$/, '');
  let quantity = 1;
  // Con columna de cantidad delante ("Cnt."), el primer número es la cantidad aunque el nombre
  // empiece también por un número ("1 40 B.MINI PAPELERA").
  const q = s.match(leadingQty ? /^(\d{1,3})\s+(?=\S)/ : /^(\d{1,2})\s+(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])/);
  if (q) {
    quantity = Number(q[1]) || 1;
    s = s.slice(q[0].length);
  }
  s = s.replace(/^[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9]+/, '').replace(/[\s\-.:,;+]+$/, '').trim();
  return { name: s.slice(0, 60), quantity };
}

/**
 * Productos del ticket: las líneas con nombre e importe entre la cabecera y el total.
 * "2 x 1,15   2,30" debajo de un nombre es la cantidad de ese producto; una línea en negativo
 * es una devolución o un descuento.
 */
function findLines(lines: string[]): ReceiptLine[] {
  const norm = lines.map(normalize);
  // La cabecera de columnas no lleva importes (si los lleva, es un producto con "UD" en el nombre).
  // "DESCRIPCIÓN CANTIDAD PRECIO KG TOTAL" (Dia) también es cabecera, aunque diga "total".
  let start = norm.findIndex(
    (l, i) =>
      COLUMNS.test(l) ||
      (!amountsIn(lines[i]).length && ((HEADER.test(l) && !NOT_ITEM.test(l.replace(/importe|\bimp\./g, ''))) || (/descripcion/.test(l) && /cantidad|precio/.test(l)))),
  );
  // La cantidad va en la primera columna ("Cnt. Descripción", Mercadona).
  const leadingQty = start >= 0 && /^\W*(?:cnt|cant|uds?)\b/.test(norm[start]);
  // La cantidad va detrás del nombre ("6 ud", Dia): la cabecera tiene una columna "Cantidad" en medio.
  const unitsColumn = start >= 0 && !leadingQty && /\bcantidad\b/.test(norm[start]);
  if (start < 0) start = norm.findIndex((l) => /factura simplificada|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(l));
  const out = linesFrom(lines, norm, start, { leadingQty, unitsColumn });
  // Sin cabecera, la primera fecha puede estar al final (Carrefour): entonces se lee desde arriba.
  return out.length === 0 && start >= 0 ? linesFrom(lines, norm, -1, { leadingQty: false, unitsColumn: false }) : out;
}

/** "2 x ( 1,99 )" entre el nombre y el importe de la línea (Carrefour): cantidad y precio por unidad. */
const QTY_PAREN = /^\s*(\d{1,3})\s*[xX×*]\s*\(\s*\d+[,.]\d{2}\s*\)\s*$/;

/** "6 ud" detrás del nombre (Dia): la cantidad comprada. */
const UNITS = /(?:^|\s)(\d{1,3})\s?(?:uds?|un)\.?\s*$/i;
/** Lo que queda detrás del precio por unidad: el importe de la línea sin la coma ("0,69 € 414€ B"). */
const LOST_COMMA = /[,.]\d{2}[^\d,.]+?(\d{2,6})\s*€?\s*[AB]?\s*$/;

function linesFrom(lines: string[], norm: string[], start: number, { leadingQty, unitsColumn }: { leadingQty: boolean; unitsColumn: boolean }): ReceiptLine[] {
  const out: ReceiptLine[] = [];
  const qtyBelow = lines.some((l) => QTY_LINE.test(l));
  let pendingName: string | null = null;
  let pendingQty: number | null = null;
  for (let i = start + 1; i < lines.length; i++) {
    // El total cierra la lista. Si aún no hay productos, es la cabecera de columnas mal leída ("TOTAL IA").
    if ((STRONG.test(norm[i]) && !/articulos|art\. vendidos/.test(norm[i])) || ITEM_COUNT.test(norm[i])) {
      if (out.length) break;
      pendingName = null;
      continue;
    }
    if (NOT_ITEM.test(norm[i]) || SECTION.test(lines[i])) {
      pendingName = null;
      continue;
    }
    // Nombre con su cantidad debajo: lo que parezca un importe ("BOTEL 1.5L" → "1.51") es parte del nombre.
    if (QTY_LINE.test(lines[i + 1] ?? '') && !QTY_LINE.test(lines[i]) && letters(lines[i]) >= 3) {
      pendingName = cleanName(lineAmounts(lines[i].replace(/(\d)[,.](\d)/g, '$1·$2')).rest.replace(/·/g, '.')).name;
      continue;
    }
    const paren = pendingName ? lines[i].match(QTY_PAREN) : null;
    if (paren) {
      pendingQty = Number(paren[1]) || 1;
      continue;
    }
    const { amounts, negative, rest: raw } = lineAmounts(lines[i]);
    const units = unitsColumn ? raw.match(UNITS) : null;
    const rest = units ? raw.slice(0, units.index) : raw;
    const cleaned = cleanName(rest, leadingQty);
    const name = cleaned.name;
    // Si el ticket pone las cantidades debajo ("6 X 1.97€"), un número delante del nombre es una mancha del margen.
    // (Con la cantidad en la primera columna no hay duda: lo de "debajo" serían las filas del IVA, "10% 8,00".)
    const quantity = units ? Number(units[1]) || 1 : qtyBelow && !leadingQty ? 1 : cleaned.quantity;
    // La cantidad que dice el ticket en su columna (no la que se deduce).
    const statedQty = units || leadingQty ? quantity : null;
    const qtyLine = rest.match(/^\s*-?\s*(\d+(?:[,.]\d+)?)\s*[xX×*%]\s*$/) || (letters(rest) < 3 && /[xX×*%]/.test(rest));
    if (amounts.length === 0) {
      // Nombre largo cuyo importe va en la línea siguiente (con "2 x 1,15").
      pendingName = letters(rest) >= 3 ? name : null;
      pendingQty = null;
      continue;
    }
    const cents = amounts[amounts.length - 1] * (negative ? -1 : 1);
    if ((qtyLine || letters(name) < 3) && pendingName) {
      const m = lines[i].match(/(-?\d+(?:[,.]\d+)?)\s*[xX×*%]/) ?? lines[i].match(QTY);
      const qty = pendingQty ?? (m ? Math.abs(Number(m[1].replace(',', '.'))) || 1 : 1);
      out.push({ name: pendingName, cents, quantity: qty });
      pendingName = null;
      pendingQty = null;
      continue;
    }
    pendingName = null;
    if (letters(name) < 3) continue;
    // Sin columna «Cnt.», un número delante del nombre y dos importes (Mercadona con foto:
    // "6 PAPEL HUMEDO WC 1,55 9,30") también es cantidad × precio y se comprueba igual.
    const leading = statedQty == null && !qtyBelow && amounts.length >= 2 && cleaned.quantity > 1 ? cleaned.quantity : null;
    if ((statedQty ?? leading) != null && !negative) {
      const checked = checkUnitPrice(lines[i], amounts, (statedQty ?? leading)!, units != null);
      if (checked) {
        out.push({ name, cents: checked.cents, quantity: (statedQty ?? leading)!, ...(checked.mismatch ? { priceMismatch: true as const } : {}) });
        continue;
      }
    }
    // Con dos importes, el primero es el precio por unidad y el último el de la línea.
    const qty = amounts.length >= 2 && amounts[0] > 0 ? Math.max(quantity, Math.round(amounts[amounts.length - 1] / amounts[0])) : quantity;
    out.push({ name, cents, quantity: qty });
  }
  return out;
}

/**
 * Cantidad × precio por unidad debe dar el importe de la línea. Sirve para recuperar un importe
 * mal leído (sin coma, "414€", o con una cifra de más delante, "14,14") y, si no hay arreglo,
 * para marcar la línea. Sin precio por unidad no hay nada que comprobar (null).
 */
function checkUnitPrice(line: string, amounts: number[], qty: number, unitsColumn: boolean): { cents: number; mismatch: boolean } | null {
  if (amounts.length >= 2) {
    const unit = amounts[0];
    const last = amounts[amounts.length - 1];
    const expected = qty * unit;
    if (last === expected) return { cents: last, mismatch: false };
    if (last > expected && String(last).endsWith(String(expected))) return { cents: expected, mismatch: false };
    return { cents: last, mismatch: true };
  }
  // Un solo importe con la columna "6 ud": si detrás queda un número sin coma, ese importe es el
  // precio por unidad y el número es el importe de la línea que perdió la coma.
  const lost = unitsColumn && amounts.length === 1 ? line.match(LOST_COMMA) : null;
  if (!lost) return null;
  const expected = qty * amounts[0];
  const digits = lost[1];
  if (digits === String(expected) || digits.endsWith(String(expected))) return { cents: expected, mismatch: false };
  return { cents: expected, mismatch: true };
}

/**
 * Letras que la lectura confunde con números dentro de un importe: "1,2O" → "1,20", "l,85" → "1,85",
 * "3,O5" → "3,05". Solo si el trozo ya tiene al menos dos cifras de verdad, para no tocar palabras.
 */
const LOOKALIKE: Record<string, string> = { O: '0', o: '0', D: '0', Q: '0', l: '1', I: '1', '|': '1', S: '5', B: '8' };
const LOOKALIKE_AMOUNT = /(?<![A-Za-zÁÉÍÓÚÑáéíóúñ\d])([\dOoDQlI|SB]{1,4})([,.])([\dOoDQlI|SB]{2})(?![A-Za-zÁÉÍÓÚÑáéíóúñ\d])/g;

export function fixLookalikeDigits(line: string): string {
  return line.replace(LOOKALIKE_AMOUNT, (m, a: string, sep: string, b: string) => {
    const digits = (a + b).replace(/\D/g, '').length;
    if (digits < 2 || digits === a.length + b.length) return m;
    const fix = (t: string) => t.replace(/[OoDQlI|SB]/g, (c) => LOOKALIKE[c]);
    return fix(a) + sep + fix(b);
  });
}

/** Primera fecha válida del ticket que no sea futura (dd/mm/aa, dd-mm-aaaa, dd.mm.aaaa, aaaa-mm-dd). */
function findDate(text: string, todayIso: string): string | null {
  const re = /(?<!\d)(?:(\d{4})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{1,2})|(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4}|\d{2}))(?!\d)/g;
  for (const m of text.matchAll(re)) {
    const d = Number(m[3] ?? m[4]);
    const mo = Number(m[2] ?? m[5]);
    let y = Number(m[1] ?? m[6]);
    if (y < 100) y += 2000;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    const date = new Date(y, mo - 1, d);
    if (date.getMonth() !== mo - 1) continue; // 31/02 no existe
    const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (iso > todayIso || y < 2000) continue;
    return iso;
  }
  return null;
}

/** Tienda conocida en un texto ya normalizado (minúsculas y sin tildes). */
export function knownMerchant(normalized: string): { name: string; category: string } | null {
  return MERCHANTS.find((m) => m.match.test(normalized)) ?? null;
}

/** Categoría por palabras sueltas (restaurante, farmacia, gasolina…) en un texto normalizado. */
export function genericCategory(normalized: string): string | null {
  return GENERIC_CATEGORY.find((g) => g.match.test(normalized))?.category ?? null;
}

function findMerchant(lines: string[]): { name: string | null; category: string | null } {
  const all = normalize(lines.join('\n'));
  const known = knownMerchant(all);
  if (known) return { name: known.name, category: known.category };
  const category = genericCategory(all);
  // Si no es una tienda conocida, la primera línea con texto suele ser el nombre del comercio.
  const first = lines.find((l) => {
    const letters = l.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ]/g, '');
    return letters.length >= 3 && letters.length / l.trim().length > 0.6 && !/ticket|factura|simplificada/i.test(l);
  });
  return { name: first ? tidy(first) : null, category };
}

function tidy(s: string): string {
  const t = s.replace(/\s+/g, ' ').trim().slice(0, 40);
  return t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t;
}

/** Saca importe total, fecha, comercio y productos del texto leído en un ticket. Todo es una sugerencia. */
export function parseReceipt(text: string, todayIso: string): ReceiptGuess {
  const lines = text
    .split(/\r?\n/)
    // Los puntos de relleno ("Total a pagar.........4,14 €") pegados al importe no dejan verlo.
    .map((l) => fixLookalikeDigits(l.replace(/[.·…—–_]{3,}[.·…—–_\s-]*/g, ' ').trim()))
    .filter(Boolean);
  const merchant = findMerchant(lines);
  const items = findLines(lines);
  const sum = items.length >= 2 ? items.reduce((a, l) => a + l.cents, 0) : null;
  const { cents: total, certainty } = findTotal(lines, sum, items.length);
  return {
    amountCents: total,
    totalCertainty: certainty,
    date: findDate(text, todayIso),
    merchant: merchant.name,
    categoryName: merchant.category,
    lines: items,
    linesMatchTotal: sum != null && sum === total,
  };
}

/**
 * De varias lecturas del mismo ticket (con la foto preparada de distintas formas), la mejor:
 * la que cuadra con su total y, si no, la que más productos ha sacado. El total que más
 * lecturas repiten gana aunque venga de otra.
 */
export function bestReading(readings: ReceiptGuess[]): ReceiptGuess | null {
  if (readings.length === 0) return null;
  const score = (r: ReceiptGuess) => (r.linesMatchTotal ? 1000 : 0) + r.lines.length * 10 + (r.amountCents != null ? 5 : 0) + (r.date ? 1 : 0);
  const best = [...readings].sort((a, b) => score(b) - score(a))[0];
  if (best.linesMatchTotal) return best;
  // El total: el que más lecturas repiten y, si no, el que se leyó de un sitio más fiable.
  // Un total que no llega a la mitad de lo que suman los productos es un importe mal leído.
  const bestSum = best.lines.reduce((a, l) => a + l.cents, 0);
  const plausible = (v: number) => best.lines.length < 3 || v >= bestSum / 2;
  const votes = new Map<number, number>();
  for (const r of readings) if (r.amountCents != null && plausible(r.amountCents)) votes.set(r.amountCents, (votes.get(r.amountCents) ?? 0) + 10 + r.totalCertainty);
  const [total] = [...votes.entries()].sort((a, b) => b[1] - a[1])[0] ?? [best.amountCents];
  const lines = total != null ? correctDigits(best.lines, total) : null;
  const certainties = readings.filter((r) => r.amountCents === total).map((r) => r.totalCertainty);
  return {
    ...best,
    amountCents: total,
    lines: lines ?? best.lines,
    linesMatchTotal: lines != null,
    totalCertainty: certainties.length ? Math.max(...certainties) : best.totalCertainty,
    date: best.date ?? readings.find((r) => r.date)?.date ?? null,
    // Mejor una tienda reconocida (trae su categoría) que la primera línea de texto.
    merchant: (best.categoryName ? best.merchant : readings.find((r) => r.categoryName)?.merchant) ?? best.merchant ?? readings.find((r) => r.merchant)?.merchant ?? null,
    categoryName: best.categoryName ?? readings.find((r) => r.categoryName)?.categoryName ?? null,
  };
}

/** Cifras que la lectura de una foto confunde entre sí (en los dos sentidos). */
const DIGIT_MIXUPS: Record<string, string[]> = { '0': ['8'], '1': ['7'], '3': ['8'], '5': ['6'], '6': ['5', '8'], '7': ['1'], '8': ['0', '3', '6'] };

/** Cada forma de leer un importe cambiando una o dos cifras confundibles, con lo que cambia y cuántas cifras toca. */
function digitVariants(cents: number): { cents: number; cost: number }[] {
  const s = String(cents);
  const out: { cents: number; cost: number }[] = [];
  const walk = (t: string, from: number, cost: number) => {
    for (let i = from; i < t.length; i++) {
      for (const d of DIGIT_MIXUPS[t[i]] ?? []) {
        if (i === 0 && d === '0') continue;
        const next = t.slice(0, i) + d + t.slice(i + 1);
        out.push({ cents: Number(next), cost: cost + 1 });
        if (cost === 0) walk(next, i + 1, 1);
      }
    }
  };
  walk(s, 0, 0);
  return out;
}

/**
 * Si la suma de los productos no da el total por poco, busca la cifra mal leída: un 7 que salió
 * como 1, un 8 como 3… Solo cambia uno o dos productos (tres cifras como mucho) y solo si hay una
 * única forma más sencilla de cuadrar; si no, no toca nada (null). Lo cambiado queda marcado para
 * revisarlo. Devuelve las líneas ya cuadradas con el total, o null si no se ha podido.
 */
export function correctDigits(lines: ReceiptLine[], total: number): ReceiptLine[] | null {
  const sum = lines.reduce((a, l) => a + l.cents, 0);
  const diff = total - sum;
  if (lines.length < 3) return null;
  if (diff === 0) return lines;
  if (Math.abs(diff) > total / 2) return null;
  const options = lines.map((l) => (l.cents > 0 && !l.corrected ? digitVariants(l.cents) : []));
  let bestCost = Infinity;
  let found: Map<number, number>[] = [];
  const consider = (cost: number, change: Map<number, number>) => {
    if (cost > 3 || cost > bestCost) return;
    if (cost < bestCost) {
      bestCost = cost;
      found = [];
    }
    const key = [...change].sort((x, y) => x[0] - y[0]).join(';');
    if (!found.some((f) => [...f].sort((x, y) => x[0] - y[0]).join(';') === key)) found.push(change);
  };
  options.forEach((opts, i) => {
    for (const a of opts) {
      if (a.cents - lines[i].cents === diff) consider(a.cost, new Map([[i, a.cents]]));
      for (let j = i + 1; j < lines.length; j++) {
        for (const b of options[j]) {
          if (a.cents - lines[i].cents + b.cents - lines[j].cents === diff) consider(a.cost + b.cost, new Map([[i, a.cents], [j, b.cents]]));
        }
      }
    }
  });
  if (found.length !== 1) return null;
  const [change] = found;
  return lines.map((l, i) => (change.has(i) ? { ...l, cents: change.get(i)!, corrected: true as const } : l));
}
