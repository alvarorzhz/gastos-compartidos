import { describe, expect, it, vi } from 'vitest';
import { compareVersions, EXPECTED_MIGRATION, healthChecks, megabytes, overallStatus, type AppHealth } from './appHealth';

vi.mock('./supabase', () => ({ supabase: {} }));

const now = new Date('2026-12-11T20:00:00Z');

function healthy(over: Partial<AppHealth> = {}): AppHealth {
  return {
    checked_at: now.toISOString(),
    db_bytes: 16 * 1024 * 1024,
    migration: EXPECTED_MIGRATION,
    jobs: [
      { name: 'gastos-cada-manana', schedule: '0 8 * * *', active: true, last_status: 'succeeded', last_start: '2026-12-11T08:00:00Z', last_message: '1 row' },
      { name: 'gastos-copia-diaria', schedule: '0 3 * * *', active: true, last_status: 'succeeded', last_start: '2026-12-11T03:00:00Z', last_message: '1 row' },
    ],
    automation: {
      scheduled: true,
      last_run_at: '2026-12-11T08:00:00Z',
      last_result: '0 gastos fijos y 0 fijos personales',
      last_notified_at: '2026-12-11T08:00:02Z',
      external_backup_at: '2026-12-08T03:40:00Z',
      external_backup_note: 'copia-2026-12-08',
    },
    backups: { last_at: '2026-12-11T03:00:00Z', count: 20 },
    errors: { day: 0, week: 0, total: 0, last_at: null, unnotified: 0 },
    push: [{ name: 'Alvaro', devices: 1 }, { name: 'Patri', devices: 1 }],
    users: 2,
    ...over,
  };
}

const check = (h: AppHealth, id: string, deployedVersion: string | null = '3.35.0', appVersion = '3.35.0') =>
  healthChecks(h, { now, appVersion, deployedVersion }).find((c) => c.id === id)!;

describe('estado de la app', () => {
  it('todo en verde menos Vercel, que solo da el enlace', () => {
    const checks = healthChecks(healthy(), { now, appVersion: '3.35.0', deployedVersion: '3.35.0' });
    expect(checks.filter((c) => c.status !== 'ok').map((c) => c.id)).toEqual(['vercel']);
    expect(overallStatus(checks)).toBe('ok');
  });

  it('avisa si el móvil va por detrás de lo publicado', () => {
    expect(check(healthy(), 'version', '3.36.0').status).toBe('warn');
    expect(check(healthy(), 'version', null).status).toBe('info');
  });

  it('falta aplicar una migración', () => {
    const c = check(healthy({ migration: '0021' }), 'migration');
    expect(c.status).toBe('bad');
    expect(c.text).toContain(EXPECTED_MIGRATION);
  });

  it('copias: de cada noche y la de fuera', () => {
    expect(check(healthy({ backups: { last_at: '2026-12-08T03:00:00Z', count: 14 } }), 'backup').status).toBe('bad');
    const noExternal = healthy();
    noExternal.automation!.external_backup_at = null;
    const c = check(noExternal, 'external');
    expect(c.status).toBe('warn');
    expect(c.text).toContain('BACKUP_PASSPHRASE');
    expect(c.link?.href).toContain('secrets');
    const old = healthy();
    old.automation!.external_backup_at = '2026-11-30T03:40:00Z';
    expect(check(old, 'external').status).toBe('bad');
  });

  it('trabajo de cada mañana: fallido, parado o sin avisos', () => {
    const failed = healthy();
    failed.jobs![0] = { ...failed.jobs![0], last_status: 'failed', last_message: 'timeout' };
    expect(check(failed, 'morning').text).toContain('timeout');
    expect(check(healthy({ jobs: [] }), 'morning').status).toBe('bad');
    const stopped = healthy();
    stopped.automation!.last_run_at = '2026-12-09T08:00:00Z';
    expect(check(stopped, 'morning').status).toBe('bad');
    const silent = healthy();
    silent.automation!.last_notified_at = '2026-12-10T08:00:00Z';
    expect(check(silent, 'morning').status).toBe('warn');
    // Sin acceso a pg_cron se mira solo la última vez que trabajó.
    expect(check(healthy({ jobs: null }), 'morning').status).toBe('ok');
  });

  it('errores: rojo si hay de hoy', () => {
    const c = check(healthy({ errors: { day: 2, week: 3, total: 5, last_at: '2026-12-11T19:00:00Z', unnotified: 1 } }), 'errors');
    expect(c.status).toBe('bad');
    expect(c.text).toContain('2 en las últimas 24 horas');
    expect(c.text).toContain('1 sin avisar');
    expect(check(healthy({ errors: { day: 0, week: 1, total: 1, last_at: '2026-12-08T19:00:00Z', unnotified: 0 } }), 'errors').status).toBe('warn');
  });

  it('avisa de quien no tiene avisos', () => {
    const c = check(healthy({ push: [{ name: 'Alvaro', devices: 1 }, { name: 'Patri', devices: 0 }] }), 'push');
    expect(c.status).toBe('warn');
    expect(c.text).toBe('Patri no tiene los avisos activados en ningún móvil.');
  });

  it('espacio de Supabase frente al plan gratis', () => {
    expect(check(healthy(), 'supabase').text).toContain('16 MB de 500 MB (3 %)');
    expect(check(healthy({ db_bytes: 400 * 1024 * 1024 }), 'supabase').status).toBe('warn');
    expect(megabytes(1.5 * 1024 * 1024)).toBe('1,5 MB');
  });

  it('compara versiones', () => {
    expect(compareVersions('3.9.0', '3.10.0')).toBeLessThan(0);
    expect(compareVersions('3.35.0', '3.35.0')).toBe(0);
  });

  it('la migración esperada es la última del repo', () => {
    const files = Object.keys(import.meta.glob('../../supabase/migrations/*.sql')).map((f) => f.split('/').pop()!).sort();
    expect(files[files.length - 1].slice(0, 4)).toBe(EXPECTED_MIGRATION);
  });
});
