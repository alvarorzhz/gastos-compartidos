import { useCallback, useEffect, useState } from 'react';
import { healthChecks, overallStatus, type AppHealth, type CheckStatus } from '../lib/appHealth';
import { APP_VERSION } from '../changelog';
import { reportError } from '../lib/errorLog';
import { supabase } from '../lib/supabase';
import { Notice, toast } from './common';
import { Icon, type IconName } from './icons';

/*
 * Ajustes → Estado de la app: solo para quien administra la app. Copias, el trabajo de cada
 * mañana, errores, avisos, uso frente a los planes gratis y versión publicada, de un vistazo.
 */

let adminCache: { userId: string; promise: Promise<boolean> } | null = null;

/** ¿Quien usa la app es quien la administra? Se pregunta una vez por cuenta (y otra si falla). */
export function isAppAdmin(userId: string): Promise<boolean> {
  if (adminCache?.userId !== userId) {
    const promise = Promise.resolve(supabase.rpc('is_app_admin')).then(({ data, error }) => {
      if (error) adminCache = null;
      return !error && data === true;
    }, () => {
      adminCache = null;
      return false;
    });
    adminCache = { userId, promise };
  }
  return adminCache.promise;
}

export function useIsAppAdmin(userId: string): boolean {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let alive = true;
    void isAppAdmin(userId).then((v) => alive && setAdmin(v));
    return () => {
      alive = false;
    };
  }, [userId]);
  return admin;
}

/** La versión publicada ahora en Vercel (version.json la genera vite.config.ts en cada build). */
async function deployedVersion(): Promise<string | null> {
  try {
    const res = await fetch('/version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return null;
    const body = (await res.json()) as { version?: unknown };
    return typeof body.version === 'string' ? body.version : null;
  } catch {
    return null;
  }
}

const STATUS: Record<CheckStatus, { icon: IconName; tile: string; label: string }> = {
  ok: { icon: 'check', tile: ' positive', label: 'Bien' },
  warn: { icon: 'alert', tile: ' warning', label: 'Ojo' },
  bad: { icon: 'alert', tile: ' negative', label: 'Falla' },
  info: { icon: 'info', tile: '', label: 'Información' },
};

export default function HealthPanel() {
  const [health, setHealth] = useState<AppHealth | null | undefined>(undefined);
  const [deployed, setDeployed] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    const [{ data, error }, version] = await Promise.all([supabase.rpc('app_health'), deployedVersion()]);
    setBusy(false);
    if (error) reportError(error, 'estado de la app');
    setHealth(error ? null : (data as AppHealth));
    setDeployed(version);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function testAlert() {
    reportError(new Error('Prueba del aviso de errores (no es un fallo de verdad)'), 'estado de la app');
    toast('Error de prueba apuntado: en unos segundos te llegará el aviso al móvil');
  }

  if (health === undefined) return <p className="muted small">Mirando cómo está todo…</p>;
  if (health === null) {
    return <Notice kind="warn">No se ha podido leer el estado. Si acabas de actualizar, falta aplicar en Supabase la última migración.</Notice>;
  }

  const checks = healthChecks(health, { now: new Date(), appVersion: APP_VERSION, deployedVersion: deployed });
  const overall = overallStatus(checks);
  const bad = checks.filter((c) => c.status === 'bad').length;
  const warn = checks.filter((c) => c.status === 'warn').length;

  return (
    <>
      <section className="settings-group" aria-labelledby="set-health">
        <h2 id="set-health">De un vistazo</h2>
        <Notice kind={overall === 'bad' ? 'error' : overall === 'warn' ? 'warn' : 'success'}>
          {overall === 'ok'
            ? 'Todo funciona.'
            : [bad && `${bad} ${bad === 1 ? 'cosa falla' : 'cosas fallan'}`, warn && `${warn} para mirar`].filter(Boolean).join(' y ') + '.'}
        </Notice>
        <ul className="list with-icons health-list">
          {checks.map((c) => (
            <li key={c.id}>
              <div className="row-item">
                <span className={'icon-tile' + STATUS[c.status].tile} aria-label={STATUS[c.status].label} role="img">
                  <Icon name={STATUS[c.status].icon} />
                </span>
                <span className="row-main">
                  <span className="row-title">{c.title}</span>
                  <span className="row-meta">{c.text}</span>
                  {c.link && (
                    <a className="small" href={c.link.href} target="_blank" rel="noopener noreferrer">{c.link.label}</a>
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
        <div className="row" style={{ gap: 'var(--s2)', flexWrap: 'wrap' }}>
          <button className="sm tinted" disabled={busy} onClick={() => void load()}>
            {busy ? 'Mirando…' : 'Volver a mirar'}
          </button>
          <button className="sm" onClick={testAlert}>Probar el aviso de errores</button>
        </div>
        <p className="note">
          Solo lo ves tú, que administras la app. Si algo falla en el móvil de alguno de los dos, te llega un aviso al momento (como mucho uno cada 10 minutos), y cada mañana otro si las copias llevan dos noches sin hacerse.
        </p>
      </section>
    </>
  );
}
