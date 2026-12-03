import { CHANGELOG, KIND_LABEL } from '../changelog';
import { Sheet } from './common';

/** Historial completo de versiones. */
export default function ChangelogSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Novedades" onClose={onClose}>
      {CHANGELOG.map((r) => (
        <section key={r.version} className="release">
          <h3>
            Versión {r.version}
            <span className="muted small"> · {new Date(r.date + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </h3>
          <ul>
            {r.changes.map((c, i) => (
              <li key={i}>
                <span className={'kind kind-' + c.kind}>{KIND_LABEL[c.kind]}</span> <span>{c.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
