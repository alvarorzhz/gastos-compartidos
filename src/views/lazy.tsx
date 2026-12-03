import { Component, Suspense, type ComponentProps, type ReactNode } from 'react';
import { monthOf } from '../lib/dates';
import { isOfflineError } from '../lib/expenseOutbox';
import { reportError } from '../lib/errorLog';
import { lazyView, preloadWhenGood } from '../lib/lazyView';
import { Notice, Spinner, type ViewProps } from './common';

/* Secciones que se descargan aparte (ver lib/lazyView.ts). Inicio va siempre en la carga principal. */
export const LazyExpenses = lazyView(() => import('./ExpensesView'));
export const LazyBalance = lazyView(() => import('./BalanceView'));
export const LazyShopping = lazyView(() => import('./ShoppingView'));
export const LazyBudget = lazyView(() => import('./BudgetView'));
export const LazyCharts = lazyView(() => import('./ChartsView'));
export const LazyPersonal = lazyView(() => import('./PersonalView'));
export const LazySettings = lazyView(() => import('./SettingsView'));
export const LazyCalendar = lazyView(() => import('./CalendarView'));
export const LazyWishes = lazyView(() => import('./WishesView'));
export const LazyMap = lazyView(() => import('./MapView'));
export const LazyExpenseForm = lazyView(() => import('./ExpenseForm'));
// La historia del mes y el resumen del año solo se ven de vez en cuando.
const LazyMonthRecap = lazyView<ViewProps & { month: string; onClose: () => void }>(() => import('./MonthStory').then((m) => ({ default: m.MonthRecap })));
const LazyYearRecap = lazyView<ViewProps & { year: string; onClose: () => void }>(() => import('./MonthStory').then((m) => ({ default: m.YearRecap })));
// El historial completo de novedades.
const LazyChangelog = lazyView(() => import('./ChangelogSheet'));

const ALL = [LazyExpenseForm, LazyExpenses, LazyBalance, LazyShopping, LazyBudget, LazyCharts, LazyPersonal, LazySettings, LazyCalendar, LazyWishes, LazyMap, LazyMonthRecap, LazyYearRecap, LazyChangelog];

/** Con buena cobertura, baja todas las secciones nada más abrir la app. */
export function preloadSections() {
  preloadWhenGood(ALL);
}

/** El formulario de gasto, que se abre encima de cualquier pantalla. */
export function ExpenseForm(props: ComponentProps<typeof LazyExpenseForm.Component>) {
  return (
    <LoadBoundary>
      <Suspense fallback={null}>
        <LazyExpenseForm.Component {...props} />
      </Suspense>
    </LoadBoundary>
  );
}

/** ¿Hay algo que contar de ese mes? (Va aquí para no cargar la historia solo para saberlo.) */
export function hasStory(props: ViewProps, month: string): boolean {
  return props.data.expenses.some((e) => monthOf(e.spent_on) === month);
}

export function MonthRecap(props: ComponentProps<typeof LazyMonthRecap.Component>) {
  return (
    <LoadBoundary>
      <Suspense fallback={null}>
        <LazyMonthRecap.Component {...props} />
      </Suspense>
    </LoadBoundary>
  );
}

export function YearRecap(props: ComponentProps<typeof LazyYearRecap.Component>) {
  return (
    <LoadBoundary>
      <Suspense fallback={null}>
        <LazyYearRecap.Component {...props} />
      </Suspense>
    </LoadBoundary>
  );
}

export function ChangelogSheet(props: ComponentProps<typeof LazyChangelog.Component>) {
  return (
    <LoadBoundary>
      <Suspense fallback={null}>
        <LazyChangelog.Component {...props} />
      </Suspense>
    </LoadBoundary>
  );
}

/** Envuelve una sección: mientras se descarga enseña «Cargando…» y si no hay forma de bajarla, lo explica. */
export function Section({ children }: { children: ReactNode }) {
  return (
    <LoadBoundary>
      <Suspense fallback={<Spinner label="Cargando…" />}>{children}</Suspense>
    </LoadBoundary>
  );
}

class LoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (!isOfflineError(error) && navigator.onLine) reportError(error, 'cargar sección');
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Notice
        kind="warn"
        icon="alert"
        action={<button className="sm tinted" onClick={() => location.reload()}>Reintentar</button>}
      >
        Esta parte de la app todavía no está guardada en el móvil y ahora no se puede descargar. Revisa la conexión y vuelve a intentarlo.
      </Notice>
    );
  }
}
