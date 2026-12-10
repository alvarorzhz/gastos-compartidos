# Guía rápida para trabajar en este repo

App web privada (PWA) para que una pareja apunte gastos comunes y lleve un presupuesto. React + TypeScript + Vite en el navegador, Supabase (Postgres con RLS, Realtime, Edge Function) detrás. Producción en Vercel, que despliega `main`. Qué hace cada sección: `README.md`.

## Dónde está cada cosa

- `src/App.tsx`: arranque, sesión, carga de datos y navegación por `#hash` (abajo en el móvil: Inicio · Gastos · + · Compra · Presupuesto; Personal y Ajustes se abren tocando tu foto, arriba). Inicio se mantiene corto a propósito (3.26.0 y 3.33.0): antes de añadir algo ahí, mejor en su sección.
- `src/views/`: una pantalla o panel por archivo (`HomeView`, `ExpensesView`, `ExpenseForm`, `ShoppingView`, `BudgetView`, `PersonalView`, `SettingsView`…). Piezas comunes en `common.tsx` e iconos en `icons.tsx`. Las secciones (menos Inicio) y el formulario de gasto se cargan aparte desde `lazy.tsx` (con buena cobertura se bajan todas al entrar, `lib/lazyView.ts`): una sección nueva va ahí. Las partes de la lista de la compra van en `src/views/shopping/`; si un archivo pasa de ~600 líneas, partirlo igual.
- `src/lib/`: lógica sin interfaz, cada archivo con su `*.test.ts` al lado. Dinero en céntimos (`money.ts`), reparto (`split.ts`), saldo (`balance.ts`), presupuesto (`budget.ts`), fijos (`recurring.ts`), tickets (`ocr.ts`, `receipt.ts`, `pdfText.ts`, y lo dudoso a revisar en `receiptDoubts.ts`), gastos extraordinarios que no cuentan para medias, previsiones, límites propuestos, coach ni comparaciones (`extraordinary.ts`, columna `extraordinary` de la `0021` en `expenses` y `personal_entries`; un cálculo nuevo de «lo normal» debe saltárselos), previsiones (`forecast.ts`, tendencia en `personalBudget.ts`, explicadas con `views/ForecastInfo.tsx`), resumen del mes en PDF (`monthReport.ts` con los datos, `pdfReport.ts` lo dibuja con pdf-lib, que solo se carga al pulsar), extracto del banco (`statement.ts`, `xlsx.ts`), exportar (`exportData.ts`, `xlsxWrite.ts`), compra (`shopping.ts`, `useShopping.ts`), historial de cambios (`history.ts`), retos de pareja (`challenges.ts`, tabla `challenges` de la `0016`), deseos y caprichos con votos (`wishes.ts`, tablas `wishes` y `wish_votes` de la `0018`), calendario del mes (`calendar.ts`), aviso para saldar (`settleUp.ts`, con su copia en `avisar`), funciones que cada uno apaga en su móvil desde Ajustes → Lo que usáis (`features.ts`: retos, deseos, mapa, historias, coach; una función nueva y opcional va ahí), resumen del año (`yearStory.ts`, reutiliza las pantallas de la historia del mes de `monthStory.ts` y `views/MonthStory.tsx`), mapa de gastos (`places.ts` agrupa por sitios, `geo.ts` pide la ubicación al apuntar; columnas `lat`/`lng` de la `0019`; la pantalla es `views/MapView.tsx` con Leaflet y trozos de OpenStreetMap, permitidos en la CSP), errores de la app (`errorLog.ts`, tabla `app_errors` de la `0015`), aviso si las copias no se hacen (`backupHealth.ts`), cola sin conexión (`expenseOutbox.ts`, y `offline.ts` para saber si un fallo es por falta de conexión), datos del espacio (`useHousehold.ts`: se abre con la copia del móvil y se pone al día detrás; el tiempo real solo vuelve a leer la parte que cambió (`TABLE_KEY`); si falla la lectura de cualquier tabla, falla la carga y se quedan los datos de antes; una tabla nueva va en `queries`, `TABLE_KEY` y la lista del tiempo real), gastos recién guardados que se enseñan sin esperar a recargar (`justSaved.ts`), tipos (`types.ts`), cliente Supabase (`supabase.ts`).
- `src/changelog.ts`: historial de versiones que la app enseña en Ajustes → Ver novedades.
- `supabase/migrations/`: esquema numerado `00NN_nombre.sql`. `supabase/tests/10_rls_test.sql`: pruebas de permisos (`scripts/test-db.sh`). Las copias diarias (`run_backup`, tabla `backups`) están en `0014` y `0017` (si añades una tabla con datos, añádela también a `run_backup`); el historial (`expense_changes`) en `0014`; la 0014 también apunta las migraciones en `supabase_migrations.schema_migrations`: cada migración nueva debe añadir ahí su fila.
- `e2e/`: pruebas de pantallas con Playwright contra un Supabase de mentira (`fakeSupabase.ts`); `npm run test:screens`. Si una pantalla nueva lee una tabla nueva, añadirla a `sampleData()`.
- `supabase/functions/avisar/`: Edge Function de avisos push, Apple Pay y trabajo de cada mañana. Un solo archivo (se pega tal cual en Supabase); la lógica sin red va en funciones exportadas, probadas en `index.test.ts` con Vitest (`vite.config.ts` traduce sus `npm:`/`jsr:`). CI comprueba sus tipos con `deno check`.
- `.github/workflows/copia.yml`: copia semanal cifrada fuera de Supabase (pg_dump), con prueba de que se carga. Cómo recuperar: `README.md`.
- `vercel.json`: cabeceras de seguridad (CSP). `vite preview` las repite, así que las pruebas de pantallas fallan si algo queda bloqueado: si la app empieza a hablar con otro dominio, añádelo a `connect-src`.
- `public/sw.js`: service worker (app sin conexión y avisos). Abre la copia guardada si internet tarda más de 3 s y borra del móvil los archivos de versiones viejas según `app-files.json` (lo genera `vite.config.ts`).
- `scripts/copy-ocr.mjs`: copia el lector de tickets a `public/ocr` antes de `dev` y `build` (sin CDNs).

## Reglas del proyecto

- Todo lo que ve el usuario va en español, con tono cercano.
- Un fallo inesperado que se captura y se traga en silencio, mejor apuntarlo con `reportError` (`errorLog.ts`) para que salga en Ajustes → Errores de la app.
- Cada cambio en la app sube la versión en `package.json` y añade su entrada al principio de `src/changelog.ts` (`nuevo` / `mejora` / `correccion`); un test exige que coincidan. 1.X.0 funciones nuevas, 1.0.X correcciones, X.0.0 solo si lo pide el dueño. Cambios solo de documentación o de CI no suben versión.
- Migraciones: archivo nuevo en `supabase/migrations/` (nunca editar uno ya aplicado). Las aplica el dueño a mano en el SQL Editor de Supabase antes de fusionar la PR.
- Toda tabla nueva lleva RLS con `is_member(...)` (o solo el dueño en lo personal) y sus pruebas en `10_rls_test.sql`. Un espacio tiene como máximo 2 miembros.
- Nunca guardar claves en el repo.
- Antes de subir: `npm run lint`, `npm test`, `npm run build` y `npm run test:screens`. CI (`.github/workflows/ci.yml`) repite eso, `deno check` de la función y las pruebas de base de datos, en un solo trabajo y solo en las PR (no al fusionar, ni si la PR solo toca `.md` o `.claude/`) para gastar pocos minutos: no partirlo en varios trabajos, porque GitHub redondea cada uno al minuto. Con CI en verde, se puede fusionar la PR (squash).

## Reparto del trabajo entre modelos

El Claude principal (Opus) planifica, decide la arquitectura, resuelve los fallos difíciles que cruzan varios archivos y revisa lo que hacen los demás. Delega la ejecución en los subagentes de `.claude/agents/`:

- `explorer` (Haiku, solo lectura): «¿dónde y cómo está hecho X?» y resúmenes de archivos largos.
- `implementer` (Sonnet): escribe el código de un plan ya claro: componentes, refactors acotados, migraciones y tests.
- `test-runner` (Haiku): pasa lint, tests, build y pruebas de pantallas y devuelve solo los fallos.
- `reviewer` (Sonnet; con `model: opus` si toca dinero, RLS, migraciones o borrados): revisa el diff antes del commit.

Flujo habitual: explorar → plan del principal → implementar → test-runner → reviewer → el principal decide, sube versión y hace commit. Para cambios pequeños (una línea, un texto) el principal puede hacerlo directamente sin delegar.
