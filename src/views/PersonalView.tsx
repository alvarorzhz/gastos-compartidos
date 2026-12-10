import { useMemo, useState } from 'react';
import { formatDay, formatDayHeading, monthOf } from '../lib/dates';
import { formatEuros } from '../lib/money';
import { categoryProposals, dismissedProposals, myCommonShare, personalMonth } from '../lib/personal';
import { frequencyText, monthlyEquivalent, nextDate } from '../lib/recurring';
import type { PersonalEntry, PersonalRecurring } from '../lib/types';
import { capitalize, CategoryIcon, CountUp, EmptyState, MonthNav, Notice, Sheet, type ViewProps, useMonth } from './common';
import { Icon } from './icons';
import { useFeatures } from '../lib/features';
import ImportStatement from './ImportStatement';
import { PersonalBudgetSection, PersonalTrends } from './PersonalBudget';
import PersonalCoach from './PersonalCoach';
import PersonalReviewSheet, { PersonalReviewCard, usePersonalReview } from './PersonalReview';
import Recategorize from './Recategorize';
import { PersonalForm } from './PersonalForm';

export default function PersonalView(props: ViewProps) {
  const { data, me } = props;
  const [month, setMonth] = useMonth();
  const has = useFeatures();
  const [editing, setEditing] = useState<PersonalEntry | 'expense' | 'income' | null>(null);
  const [template, setTemplate] = useState<PersonalRecurring | null>(null);
  const [showFixed, setShowFixed] = useState(false);
  const [importing, setImporting] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const review = usePersonalReview(data.personal, data.personalRecurring);
  const [sorting, setSorting] = useState(false);
  const proposals = useMemo(() => categoryProposals(data.personal, dismissedProposals()), [data.personal]);

  const sum = personalMonth(data.personal, month);
  const common = myCommonShare(me, data.expenses, month);
  const entries = data.personal.filter((e) => monthOf(e.entry_on) === month);
  const days = [...new Set(entries.map((e) => e.entry_on))];

  return (
    <>
      <Notice icon="lock">Solo tú ves esta sección. No cuenta en los gastos comunes.</Notice>
      <MonthNav month={month} onChange={setMonth} />

      <section className="card hero" aria-label="Tu mes">
        <div>
          <p className="stat-label">Te queda este mes</p>
          <p className={'stat-big' + (sum.netCents < 0 ? ' negative' : '')}><CountUp cents={sum.netCents} /></p>
        </div>
        <div className="stat-grid">
          <div className="stat-tile">
            <span className="stat-label">Ingresos</span>
            <strong className={sum.incomeCents > 0 ? 'positive' : ''}>{formatEuros(sum.incomeCents)}</strong>
          </div>
          <div className="stat-tile">
            <span className="stat-label">Gastos personales</span>
            <strong className={sum.expenseCents > 0 ? 'negative' : ''}>{sum.expenseCents > 0 ? '−' : ''}{formatEuros(sum.expenseCents)}</strong>
          </div>
        </div>
        {common > 0 && (
          <p className="muted small">
            Tu parte de los gastos comunes este mes es {formatEuros(common)}. Contándola, te quedarían{' '}
            <strong className={sum.netCents - common < 0 ? 'negative' : ''}>{formatEuros(sum.netCents - common)}</strong>.
          </p>
        )}
        <div className="row">
          <button className="tinted grow" onClick={() => setEditing('income')}><Icon name="plus" size={18} /> Ingreso</button>
          <button className="tinted grow" onClick={() => setEditing('expense')}><Icon name="minus" size={18} /> Gasto</button>
        </div>
      </section>

      <div className="row wrap">
        <button className="pill" onClick={() => setShowFixed(true)}>
          <Icon name="repeat" size={16} /> Fijos {data.personalRecurring.length > 0 && <span className="count">{data.personalRecurring.length}</span>}
        </button>
        <button className="pill" onClick={() => setImporting(true)}>
          <Icon name="fileIn" size={16} /> Importar extracto
        </button>
      </div>

      {proposals.length > 0 && (
        <Notice icon="tag" action={<button className="sm tinted" onClick={() => setSorting(true)}>Ordenar</button>}>
          {proposals.length === 1 ? 'Un gasto en «Otros» parece' : `${proposals.length} gastos en «Otros» parecen`} de otra categoría, como Supermercado o Electrónica.
        </Notice>
      )}

      {has('coach') && <PersonalCoach {...props} month={month} />}

      <PersonalReviewCard review={review} onOpen={() => setReviewing(true)} />

      <PersonalBudgetSection {...props} month={month} />
      <PersonalTrends {...props} />

      {entries.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="user"
            title="Nada apuntado este mes"
            text="Apunta tus ingresos y gastos personales para ver cuánto te queda. Nadie más los ve."
          />
        </div>
      ) : (
        days.map((day) => {
          const items = entries.filter((e) => e.entry_on === day);
          return (
            <section key={day} className="day-group" aria-label={formatDayHeading(day)}>
              <div className="day-head"><span>{formatDayHeading(day)}</span></div>
              <ul className="list with-icons">
                {items.map((e) => (
                  <li key={e.id}>
                    <button className="row-item" onClick={() => setEditing(e)}>
                      <CategoryIcon name={e.category} />
                      <span className="row-main">
                        <span className="row-title">{e.note || e.category}</span>
                        <span className="row-meta">
                          {e.recurring_id && <><Icon name="repeat" size={14} label="Fijo" />{' '}</>}
                          {e.extraordinary && <><span className="tag">Extraordinario</span>{' '}</>}
                          {e.kind === 'income' ? 'Ingreso' : 'Gasto'}{e.note ? ` · ${e.category}` : ''}
                        </span>
                      </span>
                      <span className={'row-amount ' + (e.kind === 'income' ? 'positive' : '')}>
                        {e.kind === 'income' ? '+' : '−'}{formatEuros(e.amount_cents)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      {showFixed && !template && (
        <Sheet
          title="Ingresos y gastos fijos"
          subtitle="Se apuntan solos cada semana, mes o año."
          onClose={() => setShowFixed(false)}
          footer={
            <div className="row">
              <button className="tinted" onClick={() => { setShowFixed(false); setEditing('income'); }}><Icon name="plus" size={18} /> Ingreso fijo</button>
              <button className="tinted" onClick={() => { setShowFixed(false); setEditing('expense'); }}><Icon name="minus" size={18} /> Gasto fijo</button>
            </div>
          }
        >
          <FixedList items={data.personalRecurring} onEdit={setTemplate} />
          <p className="field-hint" style={{ marginTop: 'var(--s4)' }}>Al crear un ingreso o gasto, elige cada cuánto se repite y se apuntará solo.</p>
        </Sheet>
      )}
      {template && (
        <PersonalForm {...props} entry={null} template={template} kind={template.kind} onClose={() => setTemplate(null)} />
      )}
      {editing && (
        <PersonalForm
          {...props}
          entry={typeof editing === 'string' ? null : editing}
          kind={typeof editing === 'string' ? editing : editing.kind}
          onClose={() => setEditing(null)}
        />
      )}
      {sorting && <Recategorize {...props} proposals={proposals} onClose={() => setSorting(false)} />}
      {reviewing && <PersonalReviewSheet review={review} onClose={() => setReviewing(false)} />}
      {importing && <ImportStatement {...props} onClose={() => setImporting(false)} />}
    </>
  );
}

function FixedList({ items, onEdit }: { items: PersonalRecurring[]; onEdit: (r: PersonalRecurring) => void }) {
  if (items.length === 0) return <EmptyState icon="repeat" title="Todavía no tienes fijos" text="Por ejemplo: la nómina, el gimnasio o una suscripción." />;
  const active = items.filter((r) => r.active);
  const income = active.filter((r) => r.kind === 'income').reduce((s, r) => s + monthlyEquivalent(r), 0);
  const expense = active.filter((r) => r.kind === 'expense').reduce((s, r) => s + monthlyEquivalent(r), 0);
  const sorted = [...items].sort((a, b) => Number(b.active) - Number(a.active) || nextDate(a).localeCompare(nextDate(b)));
  return (
    <div className="stack">
      <div className="stat-grid">
        <div className="stat-tile"><span className="stat-label">Ingresos fijos al mes</span><strong className="positive">{formatEuros(income)}</strong></div>
        <div className="stat-tile"><span className="stat-label">Gastos fijos al mes</span><strong className="negative">{formatEuros(expense)}</strong></div>
      </div>
      <ul className="list with-icons">
        {sorted.map((r) => (
          <li key={r.id}>
            <button className={'row-item' + (r.active ? '' : ' paused')} onClick={() => onEdit(r)}>
              <CategoryIcon name={r.category} />
              <span className="row-main">
                <span className="row-title">{r.note || r.category}</span>
                <span className="row-meta">
                  {r.active ? `${capitalize(frequencyText(r.frequency))} · próximo ${formatDay(nextDate(r))}` : 'En pausa'} · {r.category}
                </span>
              </span>
              <span className={'row-amount ' + (r.kind === 'income' ? 'positive' : '')}>
                {r.kind === 'income' ? '+' : '−'}{formatEuros(r.amount_cents)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
