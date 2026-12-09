import { useId, useState, type FormEvent } from 'react';
import { ALERT_OPTIONS } from '../lib/alerts';
import { effectiveBudgets, monthlySummary, totals, type BudgetRow } from '../lib/budget';
import { addMonths, formatMonth, monthOf, today } from '../lib/dates';
import { centsToInput, formatEuros, parseEuros } from '../lib/money';
import { errorMessage, supabase } from '../lib/supabase';
import type { AlertPercent } from '../lib/types';
import BudgetSuggestions from './BudgetSuggestions';
import { AmountField, CategoryIcon, CountUp, MonthNav, Notice, Progress, SectionHeader, Segmented, Sheet, toast, type ViewProps, useMonth } from './common';
import { Icon, type IconName } from './icons';
import { MonthCloseSheet } from './MonthClose';
import ReportButton from './ReportButton';
import Challenges, { ProposeChallengeButton } from './Challenges';
import { ForecastLine } from './HomeView';
import { monthForecast } from '../lib/forecast';
import { budgetStreak } from '../lib/couple';
import { useFeatures } from '../lib/features';
import { hasStory, MonthRecap, YearRecap } from './lazy';
import { hasYearStory } from '../lib/yearStory';
import Savings from './Savings';

export default function BudgetView(props: ViewProps) {
  const { data } = props;
  const [month, setMonth] = useMonth();
  const [showClose, setShowClose] = useState(false);
  const [showStory, setShowStory] = useState(false);
  const [showYear, setShowYear] = useState(false);
  const [showSummaries, setShowSummaries] = useState(false);
  const has = useFeatures();
  const [editing, setEditing] = useState<BudgetRow | null>(null);
  const rows = monthlySummary(month, data.categories, data.expenses, data.budgets);
  const sum = totals(rows);
  const hasBudget = rows.some((r) => r.budgetCents != null);
  const isCurrent = month === monthOf(today());
  const forecast = isCurrent ? monthForecast(today(), data.expenses, data.recurring) : null;
  const streak = isCurrent ? budgetStreak(today(), data.categories, data.expenses, data.budgets) : 0;
  const story = has('historias') && hasStory(props, month);
  const yearStory = has('historias') && hasYearStory(data, month.slice(0, 4));
  // Solo cuenta contra el presupuesto lo gastado en categorías que lo tienen.
  const left = sum.budgetCents - sum.budgetedSpentCents;
  const ratio = sum.budgetCents > 0 ? sum.budgetedSpentCents / sum.budgetCents : 0;
  const unbudgeted = sum.spentCents - sum.budgetedSpentCents;
  const status = sum.budgetCents <= 0 ? null : ratio > 1 ? 'over' : ratio >= 0.85 ? 'warn' : 'ok';

  return (
    <>
      <MonthNav month={month} onChange={setMonth} />

      <section className="card hero" aria-label={`Presupuesto de ${formatMonth(month)}`}>
        <div className="hero-top">
          <div className="hero-label">
            <p className="stat-label">{!hasBudget ? 'Gastado este mes' : left >= 0 ? 'Presupuesto restante' : 'Por encima del presupuesto'}</p>
            {status && (
              <span className={'status-pill status-' + status}>
                <Icon name={status === 'ok' ? 'check' : 'alert'} size={15} />
                {status === 'ok' ? 'Vais bien' : status === 'warn' ? 'Vais justos' : 'Os habéis pasado'}
              </span>
            )}
          </div>
          <p className={'stat-big' + (hasBudget && left < 0 ? ' negative' : '')}><CountUp cents={hasBudget ? Math.abs(left) : sum.spentCents} /></p>
        </div>
        {sum.budgetCents > 0 && <Progress value={sum.budgetedSpentCents} max={sum.budgetCents} label="Presupuesto gastado" shakeKey={isCurrent ? `${month}:total` : undefined} />}
        {hasBudget && (
        <div className={'stat-grid' + (sum.budgetCents > 0 ? ' three' : '')}>
          <div className="stat-tile">
            <span className="stat-label">Presupuesto</span>
            <strong>{sum.budgetCents ? formatEuros(sum.budgetCents) : 'Sin poner'}</strong>
          </div>
          <div className="stat-tile">
            <span className="stat-label">Gastado</span>
            <strong><CountUp cents={sum.spentCents} fromZero={false} /></strong>
          </div>
          {sum.budgetCents > 0 && (
            <div className="stat-tile">
              <span className="stat-label">Usado</span>
              <strong>{Math.round(ratio * 100)} %</strong>
            </div>
          )}
        </div>
        )}
        {hasBudget && unbudgeted > 0 && (
          <p className="muted small">De lo gastado, {formatEuros(unbudgeted)} son de categorías sin presupuesto y no cuentan para el límite.</p>
        )}
        {!hasBudget && (
          <Notice>
            Aún no tenéis presupuesto este mes. Toca una categoría de abajo para ponerle un límite: se mantendrá los meses siguientes hasta que lo cambies.
          </Notice>
        )}
        {forecast && <ForecastLine forecast={forecast} budget={sum.budgetCents} budgetedShare={sum.spentCents > 0 ? sum.budgetedSpentCents / sum.spentCents : 1} />}
        {streak > 0 && (
          <p className="streak">
            <span aria-hidden>🔥</span>
            <span>{streak === 1 ? 'El mes pasado cumplisteis el presupuesto.' : `Lleváis ${streak} meses seguidos dentro del presupuesto.`} {status === 'over' ? '¡A recuperar la racha!' : '¡Seguid así!'}</span>
          </p>
        )}
        {/* Desde la 3.33.0, los resúmenes van todos juntos en una lista, para no llenar esto de botones. */}
        <div className="row wrap">
          <button className="pill" onClick={() => setShowSummaries(true)}><Icon name="list" size={16} /> Resúmenes</button>
          {isCurrent && has('retos') && <ProposeChallengeButton {...props} />}
        </div>
      </section>

      {isCurrent && has('retos') && <Challenges {...props} hideIdle />}

      {isCurrent && <BudgetSuggestions {...props} month={month} collapsed />}

      <section className="section" aria-labelledby="budget-categories">
        <SectionHeader id="budget-categories" title="Por categoría" />
        <ul className="list with-icons">
          {rows.map((r) => (
            <BudgetLine key={r.category.id + month} row={r} shakeKey={isCurrent ? `${month}:${r.category.id}` : undefined} onOpen={() => setEditing(r)} />
          ))}
        </ul>
        <p className="muted small" style={{ padding: '0 var(--s1)' }}>
          Toca una categoría para cambiar su presupuesto o cuándo avisar. Los avisos salen en Inicio.
        </p>
      </section>

      <Savings {...props} />

      {editing && <BudgetSheet {...props} month={month} row={editing} onClose={() => setEditing(null)} />}
      {showSummaries && (
        <Sheet title="Resúmenes" subtitle={formatMonth(month)} onClose={() => setShowSummaries(false)}>
          <ul className="list with-icons summaries">
            {story && <SummaryRow icon="sparkles" title="Historia del mes" meta="El mes contado en pantallas" onClick={() => { setShowSummaries(false); setShowStory(true); }} />}
            <SummaryRow icon="list" title="Resumen del mes" meta="Presupuesto, categorías, quién pagó y saldo" onClick={() => { setShowSummaries(false); setShowClose(true); }} />
            {yearStory && <SummaryRow icon="star" title={`Resumen de ${month.slice(0, 4)}`} meta="El año entero, en historia" onClick={() => { setShowSummaries(false); setShowYear(true); }} />}
            <SummaryRow icon="chart" title="Ver evolución" meta="Gráficos mes a mes" onClick={() => { setShowSummaries(false); location.hash = '#graficos'; }} />
            <li><ReportButton data={data} month={month} className="row-item" label="Resumen en PDF" meta="Para guardarlo o enseñarlo" /></li>
          </ul>
        </Sheet>
      )}
      {showClose && <MonthCloseSheet {...props} month={month} onClose={() => setShowClose(false)} />}
      {showStory && <MonthRecap {...props} month={month} onClose={() => setShowStory(false)} />}
      {showYear && <YearRecap {...props} year={month.slice(0, 4)} onClose={() => setShowYear(false)} />}
    </>
  );
}

function SummaryRow({ icon, title, meta, onClick }: { icon: IconName; title: string; meta: string; onClick: () => void }) {
  return (
    <li>
      <button className="row-item" onClick={onClick}>
        <span className="icon-tile accent"><Icon name={icon} /></span>
        <span className="row-main"><span className="row-title">{title}</span><span className="row-meta">{meta}</span></span>
        <Icon name="chevronRight" size={18} />
      </button>
    </li>
  );
}

function BudgetLine({ row, onOpen, shakeKey }: { row: BudgetRow; onOpen: () => void; shakeKey?: string }) {
  const budget = row.budgetCents;
  const left = budget != null ? budget - row.spentCents : 0;
  const pct = budget ? Math.round((row.spentCents * 100) / budget) : 0;
  return (
    <li>
      <button className="row-item budget-item" onClick={onOpen} aria-label={`${row.category.name}: ${formatEuros(row.spentCents)}${budget != null ? ` de ${formatEuros(budget)}` : ', sin presupuesto'}. Cambiar presupuesto`}>
        <span className="row-top">
          <CategoryIcon name={row.category.name} />
          <span className="row-main">
            <span className="row-title">
              {row.category.name}
              {row.category.archived && <> <span className="tag">Archivada</span></>}
            </span>
            <span className="row-meta">{budget != null ? `${formatEuros(row.spentCents)} de ${formatEuros(budget)}` : `${formatEuros(row.spentCents)} · sin presupuesto`}</span>
          </span>
          {budget == null ? (
            <span className="link-btn small">Poner</span>
          ) : (
            <span className={'row-amount ' + (left < 0 ? 'negative' : '')}>{pct} %</span>
          )}
        </span>
        {budget != null && budget > 0 && (
          <>
            <Progress value={row.spentCents} max={budget} label={`Presupuesto de ${row.category.name}`} shakeKey={shakeKey} />
            <span className="budget-foot">
              <span className={left < 0 ? 'negative' : ''}>{left >= 0 ? `Quedan ${formatEuros(left)}` : `Os habéis pasado ${formatEuros(-left)}`}</span>
              <span>{row.category.alert_percent ? `Aviso al ${row.category.alert_percent} %` : 'Sin aviso'}</span>
            </span>
          </>
        )}
      </button>
    </li>
  );
}

type AlertValue = '80' | '90' | '100' | 'none';
const toAlertValue = (v: AlertPercent | null): AlertValue => (v == null ? 'none' : (String(v) as AlertValue));

function BudgetSheet({ data, reload, month, row, onClose }: ViewProps & { month: string; row: BudgetRow; onClose: () => void }) {
  const formId = useId();
  const [value, setValue] = useState(row.budgetCents != null ? centsToInput(row.budgetCents) : '');
  const [alertValue, setAlertValue] = useState<AlertValue>(toAlertValue(row.category.alert_percent));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(cents: number | null, alert: AlertValue) {
    setBusy(true);
    setError(null);
    const key = { household_id: data.household.id, category_id: row.category.id, month };
    if (cents !== row.budgetCents) {
      // El límite vale desde este mes hasta que se cambie. Para quitarlo, si venía de un mes
      // anterior se guarda un 0 ("sin límite desde aquí"); si no, basta con borrar el de este mes.
      const inherited = effectiveBudgets(addMonths(month, -1), data.budgets).has(row.category.id);
      const { error } =
        cents == null && !inherited
          ? await supabase.from('budgets').delete().match(key)
          : await supabase.from('budgets').upsert({ ...key, amount_cents: cents ?? 0 });
      if (error) {
        setBusy(false);
        return setError(errorMessage(error));
      }
    }
    if (alert !== toAlertValue(row.category.alert_percent)) {
      const { error } = await supabase
        .from('categories')
        .update({ alert_percent: alert === 'none' ? null : (Number(alert) as AlertPercent) })
        .eq('id', row.category.id);
      if (error) {
        setBusy(false);
        await reload();
        return setError(errorMessage(error));
      }
    }
    await reload();
    setBusy(false);
    toast(cents == null && row.budgetCents != null ? 'Presupuesto quitado' : 'Presupuesto guardado');
    onClose();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    const cents = trimmed === '' ? null : parseEuros(trimmed);
    if (trimmed !== '' && cents == null) return setError('Escribe un importe válido, por ejemplo 300 o 250,50');
    void save(cents, alertValue);
  }

  return (
    <Sheet
      title={row.category.name}
      subtitle={`${formatMonth(month)} · lleváis ${formatEuros(row.spentCents)}`}
      onClose={onClose}
      footer={
        <>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            {row.budgetCents != null && (
              <button type="button" className="danger" disabled={busy} onClick={() => save(null, alertValue)}>Quitar</button>
            )}
            <button type="submit" form={formId} className="primary lg" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
          </div>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="stack" noValidate>
        <AmountField label="Límite al mes" value={value} onChange={setValue} autoFocus />
        <Segmented
          legend="Avisar al llegar al"
          value={alertValue}
          options={ALERT_OPTIONS.map((o) => ({ value: toAlertValue(o.value), label: o.value == null ? 'No avisar' : o.label }))}
          onChange={setAlertValue}
        />
        <p className="field-hint">El límite se mantiene los meses siguientes hasta que lo cambies, y el aviso vale para todos los meses. Deja el límite vacío para quitarlo desde este mes.</p>
      </form>
    </Sheet>
  );
}
