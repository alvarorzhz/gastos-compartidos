import { useEffect, useState, type ReactNode } from 'react';
import { alertText, budgetAlerts } from '../lib/alerts';
import { balanceFor, roundBalance } from '../lib/balance';
import { monthlySummary, totals } from '../lib/budget';
import { addMonths, formatMonth, monthOf, today } from '../lib/dates';
import { formatEuros } from '../lib/money';
import { nameOf, partnerOf } from '../lib/people';
import { budgetStreak } from '../lib/couple';
import { goalProgress } from '../lib/savings';
import type { Forecast } from '../lib/forecast';
import { useFeatures } from '../lib/features';
import type { Expense, SavingsGoal } from '../lib/types';
import { staleText, useBackupHealth } from '../lib/backupHealth';
import { Avatar, CountUp, celebrate, EmptyState, MonthNav, Notice, personTone, Ring, SectionHeader, type ViewProps, useMonth } from './common';
import { ExpenseForm } from './lazy';
import Duplicates from './Duplicates';
import SettleReminder from './SettleReminder';
import FixedSuggestions from './FixedSuggestions';
import { ExpenseRow } from './ExpenseRow';
import { useListMotion } from './motion';
import { Icon, type IconName } from './icons';
import { hasStory, MonthRecap, YearRecap } from './lazy';
import { hasYearStory, yearToOffer } from '../lib/yearStory';
import { ForecastInfo } from './ForecastInfo';

/** «Ocio y Casa», «Ocio, Casa y Super». */
function listNames(names: string[]): string {
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

const go = (view: string) => () => {
  location.hash = '#' + view;
};

/*
 * Pantalla de inicio (rediseñada en la 3.23.0 con aire de iPhone): arriba lo del mes con su
 * anillo, luego los avisos que piden algo, una rejilla de «widgets» (saldo, hucha, quién paga
 * y calendario) y, al final, los dos últimos movimientos y en qué se os va. En la 3.26.0 se
 * aligeró: sin la tarjeta de lo último de la pareja ni el widget de caprichos. En la 3.33.0, otra
 * vez: fuera quién paga, el calendario, los retos, «en qué se os va», la previsión y la racha
 * (siguen en Gastos y Presupuesto), y los avisos van en una línea cada uno.
 */
export default function HomeView(props: ViewProps & { onAdd: () => void; quiet?: boolean }) {
  const { data, me, onAdd, quiet = false } = props;
  const [month, setMonth] = useMonth();
  const recentRef = useListMotion<HTMLUListElement>('li');
  const [editing, setEditing] = useState<Expense | null>(null);
  const [story, setStory] = useState<string | null>(null);
  const isCurrent = month === monthOf(today());
  // Los primeros días del mes se ofrece la historia del anterior; en meses pasados, la de ese mes.
  const storyMonth = isCurrent ? (Number(today().slice(8)) <= 10 ? addMonths(month, -1) : null) : month;
  const offerStory = storyMonth != null && hasStory(props, storyMonth);
  // A final de año (y en enero), el resumen del año entero.
  const offerYear = isCurrent ? yearToOffer(today()) : null;
  const yearReady = offerYear != null && hasYearStory(data, offerYear);
  const [showYear, setShowYear] = useState(false);

  const monthExpenses = data.expenses.filter((e) => monthOf(e.spent_on) === month);
  const rows = monthlySummary(month, data.categories, data.expenses, data.budgets);
  const sum = totals(rows);
  const partner = partnerOf(data.members, me);
  const alerts = isCurrent ? budgetAlerts(month, data.categories, data.expenses, data.budgets) : [];
  const recent = monthExpenses.slice(0, 3);
  const has = useFeatures();
  const streak = budgetStreak(today(), data.categories, data.expenses, data.budgets);
  const backups = useBackupHealth();

  // Widgets pequeños de dos en dos; si quedan impares, el último ocupa toda la fila.
  const small: { key: string; node: ReactNode }[] = [];
  if (partner) small.push({ key: 'saldo', node: <BalanceWidget {...props} partnerId={partner.user_id} /> });
  const goal = latestGoal(data);
  if (goal) small.push({ key: 'hucha', node: <GoalWidget {...props} goal={goal} /> });

  return (
    <>
      <MonthNav month={month} onChange={setMonth} compact />

      <div className="home-grid">
        <div className="home-col">
          <SpendCard
            spent={sum.spentCents}
            budgetedSpent={sum.budgetedSpentCents}
            budget={sum.budgetCents}
            count={monthExpenses.length}
            isCurrent={isCurrent}
            month={month}
          />

          <div className="home-feed">
            {isCurrent && <GoodMonth month={addMonths(month, -1)} streak={streak} quiet={quiet} />}
            {backups?.stale && (
              <Notice kind="warn" action={<button className="sm tinted" onClick={go('ajustes')}>Ver</button>}>{staleText(backups)}</Notice>
            )}
            {alerts.length > 0 && (
              <Notice
                kind={alerts.some((a) => a.spentCents > a.budgetCents) ? 'over' : 'warn'}
                action={alerts.length > 1 && <button className="sm tinted" onClick={go('presupuesto')}>Ver</button>}
              >
                {alerts.length === 1 ? alertText(alerts[0]) : `${alerts.length} categorías al límite: ${listNames(alerts.map((a) => a.category.name))}`}
              </Notice>
            )}
            {isCurrent && <SettleReminder {...props} />}
            {yearReady && has('historias') && (
              <button className="story-card story-card-year" onClick={() => setShowYear(true)}>
                <span className="story-card-icon"><Icon name="star" /></span>
                <span className="grow">
                  <strong>Vuestro {offerYear}, en historia</strong>
                  <span>El año entero: lo que más, mes a mes, vuestro sitio y mucho más.</span>
                </span>
                <Icon name="play" />
              </button>
            )}
            {offerStory && has('historias') && (
              <button className="story-card" onClick={() => setStory(storyMonth)}>
                <span className="story-card-icon"><Icon name="sparkles" /></span>
                <span className="grow">
                  <strong>Vuestro {formatMonth(storyMonth).split(' ')[0].toLowerCase()}, en historia</strong>
                  <span>El mes contado en pantallas, con sus datos curiosos.</span>
                </span>
                <Icon name="play" />
              </button>
            )}
            {isCurrent && <Duplicates {...props} onOpen={setEditing} />}
            {isCurrent && <FixedSuggestions {...props} collapsed />}
            {!partner && (
              <Notice icon="users" action={<button className="sm tinted" onClick={go('ajustes')}>Invitar</button>}>
                Aún estás solo/a en este espacio. Invita a tu pareja desde Ajustes para compartir los gastos.
              </Notice>
            )}
          </div>

          <div className="widgets">
            {small.map((w, i) => (
              <div key={w.key} className={'widget-slot' + (small.length % 2 === 1 && i === small.length - 1 ? ' widget-wide' : '')}>{w.node}</div>
            ))}
          </div>
        </div>

        <div className="home-col">
          <section className="section" aria-labelledby="home-recent">
            <SectionHeader
              id="home-recent"
              title="Últimos movimientos"
              action={monthExpenses.length > 0 && <button className="link-btn small" onClick={go('gastos')}>Ver todos</button>}
            />
            {recent.length === 0 ? (
              <div className="card">
                <EmptyState
                  icon="receipt"
                  title="Todavía no hay gastos"
                  text={isCurrent ? 'Aún no habéis añadido movimientos este mes. Apunta el primero en un momento.' : 'Ese mes no apuntasteis ningún gasto.'}
                  action={isCurrent && <button className="primary" onClick={onAdd}><Icon name="plus" /> Añadir gasto</button>}
                />
              </div>
            ) : (
              <ul className="list with-icons" ref={recentRef}>
                {recent.map((e) => (
                  <ExpenseRow key={e.id} expense={e} data={data} me={me} onOpen={setEditing} showDate />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {editing && <ExpenseForm {...props} expense={editing} onClose={() => setEditing(null)} />}
      {story && <MonthRecap {...props} month={story} onClose={() => setStory(null)} />}
      {showYear && offerYear && <YearRecap {...props} year={offerYear} onClose={() => setShowYear(false)} />}
    </>
  );
}

type BudgetStatus = 'ok' | 'warn' | 'over';

/** Tarjeta principal: gasto del mes con un anillo del presupuesto, como los de Actividad. */
export function SpendCard({ spent, budgetedSpent = spent, budget, count, isCurrent, month }: {
  spent: number;
  /** Lo gastado en categorías con presupuesto: es lo único que se compara con él. */
  budgetedSpent?: number;
  budget: number;
  count: number;
  isCurrent: boolean;
  month?: string;
}) {
  const left = budget - budgetedSpent;
  const ratio = budget > 0 ? budgetedSpent / budget : 0;
  const status: BudgetStatus | null = budget <= 0 ? null : ratio > 1 ? 'over' : ratio >= 0.85 ? 'warn' : 'ok';
  const monthName = month ? formatMonth(month).split(' ')[0].toLowerCase() : '';

  return (
    <section className="card hero" aria-label="Gasto del mes">
      <div className="hero-main">
        <div className="hero-text">
          <p className="hero-kicker">{isCurrent ? 'Lleváis gastado' : `Gastasteis en ${monthName}`}</p>
          <p className="stat-big"><CountUp cents={spent} /></p>
          {status ? (
            <span className={'status-pill status-' + status}>
              <Icon name={status === 'ok' ? 'check' : 'alert'} size={15} />
              {status === 'ok' ? (isCurrent ? 'Vais bien' : 'Bien hecho') : status === 'warn' ? (isCurrent ? 'Vais justos' : 'Muy justos') : 'Os habéis pasado'}
            </span>
          ) : (
            <span className="hero-sub">{count === 0 ? 'Sin gastos todavía' : `${count} ${count === 1 ? 'gasto' : 'gastos'}`}</span>
          )}
        </div>
        {budget > 0 && (
          <Ring ratio={ratio} size={104} stroke={13} tone={status ?? 'ok'} label={`Presupuesto gastado: ${Math.round(ratio * 100)} %`} className="hero-ring">
            <strong>{Math.round(ratio * 100)}<small>%</small></strong>
          </Ring>
        )}
      </div>
      {budget > 0 ? (
        <dl className="hero-facts">
          <div>
            <dt>{left >= 0 ? 'Quedan' : 'Os pasáis'}</dt>
            <dd className={left < 0 ? 'negative' : ''}><CountUp cents={Math.abs(left)} fromZero={false} /></dd>
          </div>
          <div>
            <dt>Presupuesto</dt>
            <dd>{formatEuros(budget)}</dd>
          </div>
          <div>
            <dt>Gastos</dt>
            <dd>{count}</dd>
          </div>
        </dl>
      ) : (
        <div className="hero-foot">
          <span>No hay presupuesto para este mes.</span>
          <button className="link-btn small" onClick={go('presupuesto')}>Poner presupuesto</button>
        </div>
      )}
    </section>
  );
}

/** Cabecera de un widget: icono de color y título, como en la pantalla de inicio del iPhone. */
function WidgetHead({ icon, tone, title }: { icon: IconName; tone: string; title: string }) {
  return (
    <span className="widget-head">
      <span className={'widget-glyph widget-glyph-' + tone}><Icon name={icon} size={14} /></span>
      <span className="widget-title">{title}</span>
    </span>
  );
}

/** Saldo entre los dos, en grande. */
function BalanceWidget({ data, me, partnerId }: ViewProps & { partnerId: string }) {
  const balance = roundBalance(balanceFor(me, data.expenses, data.settlements));
  const partnerName = nameOf(data.members, partnerId);
  return (
    <button className="widget" onClick={go('saldo')} aria-label={`Saldo entre los dos: ${balance === 0 ? 'estáis en paz' : balance > 0 ? `${partnerName} te pasa ${formatEuros(balance)}` : `le pasas ${formatEuros(-balance)} a ${partnerName}`}`}>
      <WidgetHead icon="swap" tone="blue" title="Saldo" />
      <span className="avatar-pair widget-avatars">
        <Avatar members={data.members} userId={me} size="sm" />
        <Avatar members={data.members} userId={partnerId} size="sm" />
      </span>
      <span className="widget-value">{balance === 0 ? 'En paz' : <CountUp cents={Math.abs(balance)} fromZero={false} />}</span>
      <span className="widget-caption">{balance === 0 ? 'No os debéis nada 🤍' : balance > 0 ? `${partnerName} te pasa` : `Le pasas a ${partnerName}`}</span>
    </button>
  );
}

/** La hucha en la que más recientemente se ha puesto dinero. */
function latestGoal(data: ViewProps['data']): SavingsGoal | null {
  const active = data.goals.filter((g) => !g.archived);
  if (active.length === 0) return null;
  const lastMove = (id: string) => data.contributions.find((c) => c.goal_id === id)?.created_at ?? '';
  return [...active].sort((a, b) => (lastMove(b.id) || b.created_at).localeCompare(lastMove(a.id) || a.created_at))[0];
}

/** Hucha común con un anillo de lo que lleva cada uno. */
function GoalWidget({ data, goal }: ViewProps & { goal: SavingsGoal }) {
  const p = goalProgress(goal, data.contributions);
  const left = goal.target_cents - p.savedCents;
  const pct = Math.min(100, Math.round(p.ratio * 100));
  const segments = data.members.map((m) => ({
    share: Math.max(0, p.byUser.get(m.user_id) ?? 0) / goal.target_cents,
    className: 'stroke-person-' + personTone(data.members, m.user_id),
  }));
  return (
    <button className="widget" onClick={go('presupuesto')} aria-label={`Hucha ${goal.name}: ${pct} %`}>
      <WidgetHead icon="piggy" tone="pink" title="Hucha" />
      <span className="widget-row">
        <Ring segments={segments} size={54} stroke={7} label={`${pct} % de ${goal.name}`}>
          <strong className="widget-ring-pct">{pct}%</strong>
        </Ring>
        <span className="widget-name">{goal.name}</span>
      </span>
      <span className="widget-caption">
        {left > 0 ? `Faltan ${formatEuros(left)}` : '¡Conseguido! 🎉'}
      </span>
    </button>
  );
}

/** "A este ritmo, acabaréis el mes en unos 1.350 €", comparado con el presupuesto si lo hay, con su porqué. */
export function ForecastLine({ forecast, budget, budgetedShare }: { forecast: Forecast; budget: number; budgetedShare: number }) {
  const rounded = Math.round(forecast.cents / 1000) * 1000; // a decenas de euros: es una estimación
  // Con el límite solo se compara la parte de las categorías que tienen presupuesto.
  const diff = budget - Math.round((forecast.cents * budgetedShare) / 1000) * 1000;
  const f = forecast;
  const perDay = f.variableCents / f.day;
  const shownFixed = f.pendingFixed.slice(0, 4);
  return (
    <div className="forecast">
      <Icon name="chart" size={16} />
      <div className="grow">
        <span className="forecast-text">
          A este ritmo acabaréis el mes en unos <strong>{formatEuros(rounded)}</strong>
          {budget > 0 && Math.abs(diff) >= 1000 && (
            diff > 0 ? <>: os sobrarían unos {formatEuros(diff)}.</> : <>: <span className="negative">os pasaríais unos {formatEuros(-diff)}</span>.</>
          )}
          {(budget <= 0 || Math.abs(diff) < 1000) && '.'}
          {f.pendingFixedCents > 0 && <span className="muted"> Incluye {formatEuros(f.pendingFixedCents)} de gastos fijos que aún faltan.</span>}
        </span>
        <ForecastInfo
          reliability={f.reliability}
          caveats={f.caveats}
          assumptions={<>Que seguiréis gastando en el día a día al mismo ritmo que hasta hoy y que los fijos llegan por lo de siempre. No sabe de gastos grandes que estén por venir. Se redondea a decenas de euros.</>}
        >
          <li>
            Día a día: <strong>{formatEuros(f.variableCents)}</strong> en {f.variableCount} {f.variableCount === 1 ? 'gasto' : 'gastos'} durante {f.day} días, unos {formatEuros(perDay)} al día.
            {' '}Por {f.daysInMonth} días salen unos <strong>{formatEuros(perDay * f.daysInMonth)}</strong>.
          </li>
          {f.knownCents > 0 && <li>Fijos ya apuntados{f.extraordinaryCents > 0 ? ', extraordinarios' : ''} y gastos con fecha más adelante: <strong>{formatEuros(f.knownCents)}</strong>. Cuentan tal cual, sin estirarlos.</li>}
          {shownFixed.length > 0 && (
            <li>
              Fijos que faltan: {shownFixed.map((x, i) => (
                <span key={x.note + x.date}>{i > 0 && ', '}{x.note} el {Number(x.date.slice(8))} ({formatEuros(x.cents)})</span>
              ))}
              {f.pendingFixed.length > shownFixed.length && ` y ${f.pendingFixed.length - shownFixed.length} más`}.
            </li>
          )}
          {budget > 0 && budgetedShare < 0.995 && (
            <li>Con el presupuesto solo se compara la parte de categorías con límite: el {Math.round(budgetedShare * 100)} % de lo gastado.</li>
          )}
        </ForecastInfo>
      </div>
    </div>
  );
}

const PARTY_KEY = 'gastos.fiestaMes';

/**
 * Los primeros días del mes, si el anterior acabó dentro del presupuesto, sale el confeti (una
 * vez). Desde la 3.33.0 sin tarjeta: la racha se ve en Presupuesto.
 */
function GoodMonth({ month, streak, quiet }: { month: string; streak: number; quiet: boolean }) {
  const early = Number(today().slice(8)) <= 10;
  const show = early && streak > 0 && readPartySeen() !== month;

  useEffect(() => {
    if (!show || quiet) return;
    const t = setTimeout(() => {
      celebrate(`¡${formatMonth(month).split(' ')[0]} dentro del presupuesto!`);
      try {
        localStorage.setItem(PARTY_KEY, month);
      } catch {
        // Sin almacenamiento: se vuelve a celebrar la próxima vez.
      }
    }, 500);
    return () => clearTimeout(t);
  }, [show, quiet, month]);

  return null;
}

function readPartySeen(): string | null {
  try {
    return localStorage.getItem(PARTY_KEY);
  } catch {
    return null;
  }
}
