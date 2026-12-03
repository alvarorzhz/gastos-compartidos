import { useState } from 'react';
import { Notice } from './common';
import { Icon } from './icons';
import { ChangelogSheet } from './lazy';

// El historial completo va aparte (lazy.tsx): solo se descarga al abrirlo.
const APP_VERSION = __APP_VERSION__;

const SEEN_KEY = 'gastos.versionVista';

function readSeen(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, APP_VERSION);
  } catch {
    // Sin almacenamiento (modo privado): el aviso volverá a salir, no pasa nada.
  }
}

/** Aviso que aparece una vez cuando se abre una versión que la persona aún no ha visto. */
export function WhatsNewBanner() {
  const [visible, setVisible] = useState(() => readSeen() !== APP_VERSION);
  const [open, setOpen] = useState(false);
  if (!visible) return null;

  const dismiss = () => {
    markSeen();
    setVisible(false);
    setOpen(false);
  };

  return (
    <>
      <Notice
        icon="sparkles"
        action={
          <span className="row" style={{ gap: 0, margin: '-10px -8px -10px 0' }}>
            <button className="link-btn small" onClick={() => setOpen(true)}>Ver</button>
            <button className="icon-btn" onClick={dismiss} aria-label="Cerrar aviso"><Icon name="close" size={18} /></button>
          </span>
        }
      >
        <strong>Novedades de la versión {APP_VERSION}</strong>
      </Notice>
      {open && <ChangelogSheet onClose={dismiss} />}
    </>
  );
}

/** Tarjeta de Ajustes con la versión actual y acceso al historial. */
export function VersionCard() {
  const [open, setOpen] = useState(false);
  return (
    <section className="settings-group" aria-labelledby="set-version">
      <h2 id="set-version">Versión</h2>
      <ul className="list with-icons">
        <li>
          <button className="row-item" onClick={() => setOpen(true)}>
            <span className="icon-tile accent"><Icon name="sparkles" /></span>
            <span className="row-main"><span className="row-title">Ver novedades</span><span className="row-meta">Estás usando la versión {APP_VERSION}</span></span>
            <Icon name="chevronRight" className="row-chevron" />
          </button>
        </li>
      </ul>
      {open && <ChangelogSheet onClose={() => { markSeen(); setOpen(false); }} />}
    </section>
  );
}
