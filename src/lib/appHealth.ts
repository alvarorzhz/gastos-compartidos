import { STALE_HOURS } from './backupHealth';

/*
 * Estado de la app (Ajustes → Estado de la app, solo para quien la administra).
 *
 * El servidor lo cuenta todo con app_health() (0022_estado_y_avisos_de_errores.sql) y aquí se
 * convierte en una lista de comprobaciones en verde, ámbar o rojo, con una frase para cada una.
 */

/** La última migración que esta versión de la app espera tener en Supabase. */
export const EXPECTED_MIGRATION = '0022';

/** Límites del plan gratis de Supabase (diciembre de 2026). */
export const SUPABASE_FREE_DB_BYTES = 500 * 1024 * 1024;

export const SUPABASE_USAGE_URL = 'https://supabase.com/dashboard/project/fhowginbcglylkmrhwfk/usage';
export const VERCEL_USAGE_URL = 'https://vercel.com/dashboard';
export const GITHUB_SECRETS_URL = 'https://github.com/alvarorzhz/gastos-compartidos/settings/secrets/actions';

export interface CronJob {
  name: string;
  schedule: string;
  active: boolean;
  last_status: string | null;
  last_start: string | null;
  last_message: string | null;
}

export interface AppHealth {
  checked_at: string;
  db_bytes: number;
  migration: string | null;
  /** null: no se pueden leer los trabajos programados (fuera de Supabase). */
  jobs: CronJob[] | null;
  automation: {
    scheduled: boolean;
    last_run_at: string | null;
    last_result: string | null;
    last_notified_at: string | null;
    external_backup_at: string | null;
    external_backup_note: string | null;
  } | null;
  backups: { last_at: string | null; count: number };
  errors: { day: number; week: number; total: number; last_at: string | null; unnotified: number };
  push: { name: string; devices: number }[];
  users: number;
}

export type CheckStatus = 'ok' | 'warn' | 'bad' | 'info';

export interface HealthCheck {
  id: string;
  title: string;
  status: CheckStatus;
  text: string;
  link?: { href: string; label: string };
}

const HOUR = 3_600_000;

const hoursSince = (iso: string | null | undefined, now: Date) => (iso ? (now.getTime() - new Date(iso).getTime()) / HOUR : Infinity);

/** «hoy a las 8:00», «ayer a las 3:00», «el 2 de diciembre». */
export function whenText(iso: string, now: Date): string {
  const d = new Date(iso);
  const day = (x: Date) => x.toLocaleDateString('es-ES');
  const time = d.toLocaleTimeString('es-ES', { hour: 'numeric', minute: '2-digit' });
  if (day(d) === day(now)) return `hoy a las ${time}`;
  const yesterday = new Date(now.getTime() - 24 * HOUR);
  if (day(d) === day(yesterday)) return `ayer a las ${time}`;
  return 'el ' + d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
}

export function megabytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return (mb < 10 ? mb.toFixed(1) : String(Math.round(mb))).replace('.', ',') + ' MB';
}

/** Compara versiones «3.35.0»: negativo si a es más vieja que b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff) return diff;
  }
  return 0;
}

/** Todas las comprobaciones, en el orden en que se enseñan. */
export function healthChecks(h: AppHealth, opts: { now: Date; appVersion: string; deployedVersion: string | null | undefined }): HealthCheck[] {
  const { now, appVersion, deployedVersion } = opts;
  const checks: HealthCheck[] = [];

  // 1. Versión: la de este móvil frente a la publicada en Vercel.
  if (deployedVersion === undefined) {
    checks.push({ id: 'version', title: 'Versión', status: 'info', text: `Este móvil tiene la ${appVersion}. Mirando cuál está publicada…` });
  } else if (deployedVersion === null) {
    checks.push({ id: 'version', title: 'Versión', status: 'info', text: `Este móvil tiene la ${appVersion}. No se ha podido ver cuál está publicada (¿sin conexión?).` });
  } else if (compareVersions(appVersion, deployedVersion) < 0) {
    checks.push({ id: 'version', title: 'Versión', status: 'warn', text: `Publicada la ${deployedVersion}, pero este móvil sigue con la ${appVersion}. Cierra la app del todo y vuelve a abrirla.` });
  } else {
    checks.push({ id: 'version', title: 'Versión', status: 'ok', text: `La ${deployedVersion}, la misma en Vercel y en este móvil.` });
  }

  // 2. Base de datos al día: las migraciones se aplican a mano.
  const mig = h.migration ?? '0000';
  if (mig < EXPECTED_MIGRATION) {
    checks.push({ id: 'migration', title: 'Base de datos', status: 'bad', text: `Falta aplicar en Supabase la migración ${EXPECTED_MIGRATION} (la última aplicada es la ${mig}). Algunas cosas pueden fallar hasta entonces.` });
  } else {
    checks.push({ id: 'migration', title: 'Base de datos', status: 'ok', text: `Al día: migración ${mig} aplicada.` });
  }

  // 3. Copia de cada noche, dentro de Supabase.
  const lastBackup = h.backups.last_at;
  if (!lastBackup) {
    checks.push({ id: 'backup', title: 'Copia de cada noche', status: 'warn', text: 'Todavía no hay ninguna copia guardada.' });
  } else if (hoursSince(lastBackup, now) > STALE_HOURS) {
    checks.push({ id: 'backup', title: 'Copia de cada noche', status: 'bad', text: `La última es de ${whenText(lastBackup, now)}: lleva más de dos noches sin hacerse. Revisa en Supabase el trabajo «gastos-copia-diaria».` });
  } else {
    checks.push({ id: 'backup', title: 'Copia de cada noche', status: 'ok', text: `Última ${whenText(lastBackup, now)}. Hay ${h.backups.count} guardadas.` });
  }

  // 4. Copia semanal fuera de Supabase (GitHub Actions).
  const external = h.automation?.external_backup_at ?? null;
  if (!external) {
    checks.push({
      id: 'external',
      title: 'Copia semanal fuera de Supabase',
      status: 'warn',
      text: 'No está activada: faltan los secretos SUPABASE_DB_URL y BACKUP_PASSPHRASE en GitHub. Si se perdiera el proyecto de Supabase entero, no habría copia fuera.',
      link: { href: GITHUB_SECRETS_URL, label: 'Abrir los secretos en GitHub' },
    });
  } else if (hoursSince(external, now) > 8 * 24 + 12) {
    checks.push({ id: 'external', title: 'Copia semanal fuera de Supabase', status: 'bad', text: `La última es de ${whenText(external, now)}: se ha saltado al menos un lunes. Mira la pestaña Actions de GitHub.` });
  } else {
    checks.push({ id: 'external', title: 'Copia semanal fuera de Supabase', status: 'ok', text: `Última ${whenText(external, now)}, guardada cifrada en GitHub.` });
  }

  // 5. Trabajo de las 8:00 UTC (gastos fijos y avisos del día).
  const job = h.jobs?.find((j) => j.name === 'gastos-cada-manana');
  const lastRun = h.automation?.last_run_at ?? null;
  if (h.jobs && !job) {
    checks.push({ id: 'morning', title: 'Trabajo de cada mañana', status: 'bad', text: 'No está programado en Supabase: los gastos fijos solo se apuntan al abrir la app.' });
  } else if (job && !job.active) {
    checks.push({ id: 'morning', title: 'Trabajo de cada mañana', status: 'bad', text: 'Está programado pero desactivado en Supabase.' });
  } else if (job?.last_status === 'failed') {
    checks.push({ id: 'morning', title: 'Trabajo de cada mañana', status: 'bad', text: `Falló ${job.last_start ? whenText(job.last_start, now) : 'la última vez'}${job.last_message ? ': ' + job.last_message : ''}.` });
  } else if (!lastRun) {
    checks.push({ id: 'morning', title: 'Trabajo de cada mañana', status: h.automation?.scheduled ? 'info' : 'warn', text: h.automation?.scheduled ? 'Programado. Empezará mañana por la mañana.' : 'No está activado en el servidor.' });
  } else if (hoursSince(lastRun, now) > 30) {
    checks.push({ id: 'morning', title: 'Trabajo de cada mañana', status: 'bad', text: `No trabaja desde ${whenText(lastRun, now)}. Revisa en Supabase el trabajo «gastos-cada-manana».` });
  } else {
    const notified = h.automation?.last_notified_at && Math.abs(new Date(h.automation.last_notified_at).getTime() - new Date(lastRun).getTime()) < HOUR;
    checks.push(notified
      ? { id: 'morning', title: 'Trabajo de cada mañana', status: 'ok', text: `Funcionó ${whenText(lastRun, now)}: ${h.automation?.last_result ?? 'sin novedades'}.` }
      : { id: 'morning', title: 'Trabajo de cada mañana', status: 'warn', text: `Apuntó los fijos ${whenText(lastRun, now)}, pero la función «avisar» no respondió: los avisos de ese día no salieron.` });
  }

  // 6. Errores de la app.
  const e = h.errors;
  if (e.total === 0) {
    checks.push({ id: 'errors', title: 'Errores', status: 'ok', text: 'Ningún error en los últimos 90 días.' });
  } else {
    const parts = [
      e.day ? `${e.day} en las últimas 24 horas` : 'ninguno en las últimas 24 horas',
      `${e.week} en los últimos 7 días`,
    ];
    if (e.last_at) parts.push(`el último ${whenText(e.last_at, now)}`);
    if (e.unnotified) parts.push(`${e.unnotified} sin avisar al móvil`);
    checks.push({ id: 'errors', title: 'Errores', status: e.day ? 'bad' : e.week ? 'warn' : 'ok', text: cap(parts.join(', ')) + '. El detalle está en Tus datos → Errores de la app.' });
  }

  // 7. Avisos en los móviles.
  const without = h.push.filter((p) => p.devices === 0).map((p) => p.name);
  checks.push(without.length
    ? { id: 'push', title: 'Avisos en los móviles', status: 'warn', text: `${joinNames(without)} no ${without.length === 1 ? 'tiene' : 'tienen'} los avisos activados en ningún móvil.` }
    : { id: 'push', title: 'Avisos en los móviles', status: 'ok', text: h.push.map((p) => `${p.name}: ${p.devices} ${p.devices === 1 ? 'móvil' : 'móviles'}`).join(' · ') + '.' });

  // 8. Espacio en Supabase frente al plan gratis.
  const pct = Math.round((h.db_bytes / SUPABASE_FREE_DB_BYTES) * 100);
  checks.push({
    id: 'supabase',
    title: 'Uso de Supabase (plan gratis)',
    status: pct >= 90 ? 'bad' : pct >= 70 ? 'warn' : 'ok',
    text: `Base de datos: ${megabytes(h.db_bytes)} de 500 MB (${pct} %). ${h.users} ${h.users === 1 ? 'cuenta' : 'cuentas'} de 50.000. La transferencia y las llamadas a la función se ven en su panel.`,
    link: { href: SUPABASE_USAGE_URL, label: 'Ver el uso en Supabase' },
  });

  // 9. Vercel: no da su uso sin una clave, así que solo el enlace.
  checks.push({
    id: 'vercel',
    title: 'Uso de Vercel (plan gratis)',
    status: 'info',
    text: 'El plan gratis da 100 GB de transferencia al mes; para dos personas se usa muy poco. Vercel solo lo enseña en su panel (Usage).',
    link: { href: VERCEL_USAGE_URL, label: 'Abrir Vercel' },
  });

  return checks;
}

/** Lo peor de la lista, para el resumen de arriba. */
export function overallStatus(checks: HealthCheck[]): CheckStatus {
  if (checks.some((c) => c.status === 'bad')) return 'bad';
  if (checks.some((c) => c.status === 'warn')) return 'warn';
  return 'ok';
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const joinNames = (n: string[]) => (n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1]);
