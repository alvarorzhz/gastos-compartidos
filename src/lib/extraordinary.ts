/*
 * Gastos extraordinarios (migración 0021): una mudanza, una boda, un viaje grande…
 * Son dinero de verdad, así que cuentan en totales, saldo y presupuesto del mes. Lo que
 * no hacen es desviar «lo normal»: medias, previsiones, tendencias, límites propuestos,
 * coach y comparaciones con otros meses los dejan fuera.
 */

/** Sin los extraordinarios. */
export function ordinary<T extends { extraordinary?: boolean | null }>(list: readonly T[]): T[] {
  return list.filter((x) => !x.extraordinary);
}

/** Lo que suman los extraordinarios de la lista. */
export function extraordinaryCents(list: readonly { amount_cents: number; extraordinary?: boolean | null }[]): number {
  return list.reduce((s, x) => (x.extraordinary ? s + x.amount_cents : s), 0);
}
