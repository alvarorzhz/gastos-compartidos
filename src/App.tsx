import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { balanceFor, roundBalance } from './lib/balance';
import { greeting } from './lib/couple';
import type { Member } from './lib/types';
import { setErrorContext } from './lib/errorLog';
import { isOfflineError, useQueuedVersion, withQueued } from './lib/expenseOutbox';
import { useHideSplash, useKeepSplash } from './lib/splash';
import { isConfigured, storedSession, supabase } from './lib/supabase';
import { useHousehold } from './lib/useHousehold';
import { ShoppingContext, ShoppingItemsContext, useShopping } from './lib/useShopping';
import HomeView from './views/HomeView';
import { ExpenseForm, LazyBalance, LazyBudget, LazyCalendar, LazyCharts, LazyExpenses, LazyMap, LazyPersonal, LazySettings, LazyShopping, LazyWishes, preloadSections, Section } from './views/lazy';
import { Icon, type IconName } from './views/icons';
import Login from './views/Login';
import Onboarding from './views/Onboarding';
import PendingPayments from './views/PendingPayments';
import { WhatsNewBanner } from './views/WhatsNew';
import { flushPendingDeletes, useHiddenIds, withoutHidden } from './views/undo';
import { withSaved } from './lib/justSaved';
import { readOff, useFeatures, type Feature } from './lib/features';
import { syncMutedFeatures } from './lib/push';
import { Avatar, celebrate, DialogHost, Notice, Segmented, Sheet, Toaster } from './views/common';
import { noteExpenses } from './views/motion';
import type { HouseholdData } from './lib/useHousehold';

type View = 'inicio' | 'gastos' | 'calendario' | 'mapa' | 'saldo' | 'deseos' | 'compra' | 'presupuesto' | 'graficos' | 'personal' | 'ajustes';

/*
 * Navegación: en el móvil, cuatro secciones abajo, dos a cada lado del botón central para añadir
 * un gasto; Personal y Ajustes se abren tocando tu foto, arriba (desde la 3.33.0). En el ordenador
 * van todas en la barra lateral.
 * Las secciones con dos vistas muestran un selector bajo el título. Cada vista tiene su dirección
 * (#gastos, #saldo, #presupuesto…), así que los enlaces de versiones anteriores siguen funcionando.
 */
const SECTIONS: { id: string; label: string; short?: string; icon: IconName; inMenu?: boolean; views: { id: View; label: string; feature?: Feature }[] }[] = [
  { id: 'inicio', label: 'Inicio', icon: 'home', views: [{ id: 'inicio', label: 'Inicio' }] },
  { id: 'gastos', label: 'Gastos', icon: 'receipt', views: [{ id: 'gastos', label: 'Movimientos' }, { id: 'calendario', label: 'Calendario' }, { id: 'mapa', label: 'Mapa', feature: 'mapa' }, { id: 'saldo', label: 'Saldo' }] },
  { id: 'compra', label: 'Compra', icon: 'cart', views: [{ id: 'compra', label: 'Lista de la compra' }] },
  { id: 'presupuesto', label: 'Presupuesto', short: 'Plan', icon: 'pie', views: [{ id: 'presupuesto', label: 'Presupuesto' }, { id: 'graficos', label: 'Gráficos' }, { id: 'deseos', label: 'Deseos', feature: 'deseos' }] },
  { id: 'personal', label: 'Personal', icon: 'user', inMenu: true, views: [{ id: 'personal', label: 'Personal' }] },
  { id: 'ajustes', label: 'Ajustes', icon: 'settings', inMenu: true, views: [{ id: 'ajustes', label: 'Ajustes' }] },
];

const ALL_VIEWS: View[] = SECTIONS.flatMap((s) => s.views.map((v) => v.id));
const sectionOf = (view: View) => SECTIONS.find((s) => s.views.some((v) => v.id === view)) ?? SECTIONS[0];

function readView(): View {
  const v = location.hash.slice(1);
  return ALL_VIEWS.includes(v as View) ? (v as View) : 'inicio';
}

export default function App() {
  // Si hay sesión guardada en el móvil se entra ya con ella (y con la copia de los datos), sin
  // esperar a que Supabase la renueve por internet; si al final no vale, se pide entrar.
  const [session, setSession] = useState<Session | null | undefined>(() => (isConfigured && !arrivingFromLink() ? storedSession() ?? undefined : undefined));
  useHideSplash();

  useEffect(() => {
    if (!isConfigured) return;
    // Sin conexión y con la sesión caducada, Supabase no puede renovarla pero tampoco la borra:
    // se entra igualmente con la guardada para ver la copia de los datos y apuntar gastos.
    supabase.auth.getSession().then(({ data, error }) => setSession(data.session ?? (error && isOfflineError(error) ? storedSession() : null)));
    // (Sin conexión y con la sesión caducada, getSession devuelve un error de red: se sigue con la guardada.)
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (s || event === 'SIGNED_OUT') setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!isConfigured) {
    return (
      <main className="screen-center">
        <h1>Falta configuración</h1>
        <p className="muted">Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (mira el README).</p>
      </main>
    );
  }
  if (session === undefined) return <Loading />;
  if (!session) return <Login />;
  return <Home key={session.user.id} userId={session.user.id} email={session.user.email ?? ''} />;
}

/** ¿Se abre desde el enlace del correo? Entonces se espera a la sesión nueva (puede ser otra cuenta). */
function arrivingFromLink(): boolean {
  return /access_token|error_description|[?&]code=|token_hash/.test(location.hash + location.search);
}

/** Pantalla de carga: la misma que la de index.html (allí están sus estilos), para que no se note el cambio. */
function Loading() {
  useKeepSplash();
  return (
    <main className="splash" role="status" aria-label="Cargando Gastos compartidos">
      <div className="splash-logo" aria-hidden>
        <svg viewBox="0 0 120 120">
          <defs>
            <linearGradient id="splash-tile-app" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#5a8d69" />
              <stop offset="1" stopColor="#335c40" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" rx="30" fill="url(#splash-tile-app)" />
          <g fill="none" stroke="#fff" strokeWidth="6.6" strokeLinecap="round">
            <circle className="splash-ring-a" cx="47.5" cy="60" r="22.5" />
            <circle className="splash-ring-b" cx="72.5" cy="60" r="22.5" />
          </g>
          <text className="splash-euro" x="60" y="67.6" fontFamily="Arial, Helvetica, sans-serif" fontSize="22" fontWeight="700" fill="#fff" textAnchor="middle">€</text>
        </svg>
      </div>
      <div className="splash-name">Gastos compartidos</div>
      <div className="splash-tagline">Vuestras cuentas, claras</div>
      <div className="splash-bar" aria-hidden />
      <div className="splash-slow">Está tardando más de lo normal. Revisa la conexión.</div>
    </main>
  );
}

function Home({ userId, email }: { userId: string; email: string }) {
  const { state, reload, refresh } = useHousehold(userId);
  // La lista de la compra se carga aquí para que no se pierda nada al cambiar de sección.
  const shopping = useShopping(state.status === 'ready' ? state.data.household.id : null);
  const hiddenIds = useHiddenIds();
  useQueuedVersion(); // vuelve a pintar al apuntar o subir gastos hechos sin conexión
  const [view, setView] = useState<View>(readView);
  // Vista abierta por última vez en cada sección, para volver a ella al tocar la sección.
  const [lastView, setLastView] = useState<Record<string, View>>({});
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState(false);
  const has = useFeatures();
  const householdId = state.status === 'ready' ? state.data.household.id : null;

  // Los errores de la app se apuntan con quién y en qué espacio (Ajustes → Errores de la app).
  useEffect(() => {
    setErrorContext(userId, householdId);
  }, [userId, householdId]);

  useEffect(() => {
    if (location.hash.slice(1) !== view) history.replaceState(null, '', '#' + view);
    setLastView((prev) => ({ ...prev, [sectionOf(view).id]: view }));
    window.scrollTo({ top: 0 });
  }, [view]);

  // Al salir de la app, los borrados pendientes de "Deshacer" se hacen ya.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushPendingDeletes();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flushPendingDeletes);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flushPendingDeletes);
    };
  }, []);

  // Con buena cobertura, el resto de secciones se descarga en cuanto la app está lista.
  const ready = state.status === 'ready';
  useEffect(() => {
    if (ready) preloadSections();
  }, [ready]);

  // Lo apagado en «Lo que usáis» antes de la 3.35.2 aún no estaba en el servidor: se apunta una vez.
  useEffect(() => {
    if (!ready || readOff().size === 0) return;
    void syncMutedFeatures();
  }, [ready]);

  useEffect(() => {
    const onHash = () => setView(readView());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') {
    return (
      <main className="screen-center">
        <span className="empty-icon"><Icon name="alert" size={26} /></span>
        <h1 className="empty-title">No se han podido cargar los datos</h1>
        <p className="muted small">Revisa la conexión y vuelve a intentarlo. Detalle: {state.message}</p>
        <button className="primary" onClick={reload}>Reintentar</button>
      </main>
    );
  }
  if (state.status === 'no-household') {
    return <Onboarding email={email} invitation={state.invitation} onDone={reload} />;
  }

  const data = withQueued(withoutHidden(withSaved(state.data, state.fetchedAt?.expenses), hiddenIds), userId);
  const props = { data, me: userId, reload, refresh };
  // Mientras se ve la copia del móvil (aún sin datos al día), los avisos y la fiesta esperan.
  const settling = state.fromCopy === true && !state.stale;
  noteExpenses(data.expenses.map((e) => e.id)); // para que lo recién apuntado brille un momento
  const section = sectionOf(view);
  const current = section.views.find((v) => v.id === view)!;
  const subviews = section.views.filter((v) => !v.feature || has(v.feature) || v.id === view);
  const go = (s: (typeof SECTIONS)[number]) => setView(lastView[s.id] ?? s.views[0].id);

  return (
    <ShoppingContext.Provider value={shopping}>
    <ShoppingItemsContext.Provider value={shopping.items}>
    <div className="app">
      <header className="appbar">
        <div className="appbar-inner">
          {view === 'inicio' && (
            <button className="avatar-pair appbar-pair appbar-me" onClick={() => setMenu(true)} aria-label="Personal y Ajustes">
              {state.data.members.map((m) => <Avatar key={m.user_id} members={state.data.members} userId={m.user_id} />)}
            </button>
          )}
          <div className={'appbar-title' + (view === 'inicio' ? ' appbar-hello' : '')}>
            {view === 'inicio' && <p className="appbar-kicker">{state.data.household.name}</p>}
            <h1>{view === 'inicio' ? [greeting(new Date()), firstName(state.data.members, userId)].filter(Boolean).join(', ') : section.views.length > 1 ? section.label : current.label}</h1>
          </div>
          {view !== 'inicio' && (
            <button className="appbar-me appbar-me-small" onClick={() => setMenu(true)} aria-label="Personal y Ajustes">
              <Avatar members={state.data.members} userId={userId} />
            </button>
          )}
        </div>
        {subviews.length > 1 && (
          <div className="subnav">
            <Segmented
              legend={`Vista de ${section.label}`}
              hideLegend
              value={view}
              options={subviews.map((v) => ({ value: v.id, label: v.label }))}
              onChange={setView}
            />
          </div>
        )}
      </header>

      <main className="content">
        <PendingPayments {...props} showList={view === 'inicio'} />
        <div className="view" key={view}>
          {state.stale && (
            <Notice kind="warn" icon="alert" action={<button className="sm tinted" onClick={reload}>Reintentar</button>}>
              No se han podido actualizar los datos. Revisa la conexión; lo que ves puede no estar al día.
            </Notice>
          )}
          <WhatsNewBanner />
          {view === 'inicio' && <HomeView {...props} onAdd={() => setAdding(true)} quiet={settling} />}
          <Section>
            {view === 'gastos' && <LazyExpenses.Component {...props} onAdd={() => setAdding(true)} />}
            {view === 'calendario' && <LazyCalendar.Component {...props} />}
            {view === 'mapa' && <LazyMap.Component {...props} />}
            {view === 'saldo' && <LazyBalance.Component {...props} />}
            {view === 'compra' && <LazyShopping.Component {...props} shopping={shopping} />}
            {view === 'presupuesto' && <LazyBudget.Component {...props} />}
            {view === 'graficos' && <LazyCharts.Component {...props} onAdd={() => setAdding(true)} />}
            {view === 'deseos' && <LazyWishes.Component {...props} />}
            {view === 'personal' && <LazyPersonal.Component {...props} />}
            {view === 'ajustes' && <LazySettings.Component {...props} email={email} />}
          </Section>
        </div>
      </main>

      <nav className="tabbar" aria-label="Secciones">
        <div className="tabbar-inner">
          <div className="tabbar-brand">
            <img src="/icon.svg" alt="" />
            <span className="ellipsis">{state.data.household.name}</span>
          </div>
          {SECTIONS.slice(0, 2).map((s) => (
            <TabButton key={s.id} section={s} active={s === section} onClick={() => go(s)} />
          ))}
          <button className="tab-add" onClick={() => setAdding(true)} aria-label="Añadir gasto">
            <span className="add-circle"><Icon name="plus" /><span className="add-text">Añadir gasto</span></span>
          </button>
          {SECTIONS.slice(2).map((s) => (
            <TabButton key={s.id} section={s} active={s === section} onClick={() => go(s)} />
          ))}
        </div>
      </nav>

      {menu && (
        <Sheet title="Tú" onClose={() => setMenu(false)}>
          <ul className="list with-icons">
            {SECTIONS.filter((s) => s.inMenu).map((s) => (
              <li key={s.id}>
                <button className="row-item" onClick={() => { setMenu(false); go(s); }}>
                  <span className="icon-tile accent"><Icon name={s.icon} /></span>
                  <span className="row-main">
                    <span className="row-title">{s.label}</span>
                    <span className="row-meta">{s.id === 'personal' ? 'Tus ingresos y gastos. Solo los ves tú.' : 'Vosotros, avisos, tus datos, cuenta y lo que usáis'}</span>
                  </span>
                  <Icon name="chevronRight" size={18} />
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
      {adding && <ExpenseForm {...props} expense={null} onClose={() => setAdding(false)} />}
      {!settling && <EvenCelebration data={data} me={userId} />}
      <Toaster />
      <DialogHost />
    </div>
    </ShoppingItemsContext.Provider>
    </ShoppingContext.Provider>
  );
}

/** Primer nombre de quien usa la app, para saludar ("Buenos días, Álvaro"). */
function firstName(members: Member[], userId: string): string {
  return members.find((m) => m.user_id === userId)?.display_name.trim().split(/\s+/)[0] ?? '';
}

function TabButton({ section, active, onClick }: { section: (typeof SECTIONS)[number]; active: boolean; onClick: () => void }) {
  return (
    <button className={'tab' + (section.inMenu ? ' tab-menu' : '')} onClick={onClick} aria-current={active ? 'page' : undefined} aria-label={section.label}>
      <Icon name={section.icon} />
      {/* En la barra del móvil va el nombre corto (si lo tiene) para que se lea bien; en la lateral, el completo. */}
      <span className="tab-label">{section.label}</span>
      {section.short && <span className="tab-label tab-label-short">{section.short}</span>}
    </button>
  );
}

/**
 * Cuando el saldo llega a cero porque uno de los dos anota lo que se han pasado (tú o tu pareja,
 * aunque estés en otra pantalla), sale el confeti. Al abrir la app, no.
 */
function EvenCelebration({ data, me }: { data: HouseholdData; me: string }) {
  const balance = roundBalance(balanceFor(me, data.expenses, data.settlements));
  const settlements = data.settlements.length;
  const last = useRef<{ balance: number; settlements: number } | null>(null);
  useEffect(() => {
    const before = last.current;
    last.current = { balance, settlements };
    if (before && before.balance !== 0 && balance === 0 && settlements > before.settlements) celebrate('¡Estáis en paz!');
  }, [balance, settlements]);
  return null;
}
