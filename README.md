# Gastos compartidos

App web privada, pensada para el móvil, para que dos personas apunten sus gastos comunes, vean quién debe a quién y comparen cada mes lo gastado con lo presupuestado. Versión actual: **3.35.1** (el historial completo está en [`src/changelog.ts`](src/changelog.ts) y en la app, **Ajustes → Ver novedades**).

En producción: <https://gastos-compartidos-eight.vercel.app>

## Qué hace

En el móvil, la barra de abajo tiene **Inicio · Gastos · + · Compra · Presupuesto** (en pantallas estrechas pone «Plan»). **Personal** y **Ajustes** se abren tocando tu foto, arriba a la derecha. En el ordenador todas las secciones están en la barra lateral.

**Inicio** (corto a propósito: lo demás vive en su sección)
- Lo gastado en el mes con un anillo del presupuesto: si vais bien, justos o pasados, y cuánto queda.
- Avisos en una línea que se abren al tocarlos: categorías al límite, **pagos por confirmar** de Apple Pay, **gastos repetidos** para unir en uno, gastos que parecen fijos, copias de seguridad que no se están haciendo y el confeti del buen mes.
- **Aviso para saldar**: con 50 € o más pendientes, o 30 días sin quedar en paz, sale un aviso con «Ya está saldado» (anota el pago por el saldo entero) y «Más tarde» (lo calla una semana en ese móvil). Con los avisos activados, también llega al móvil una vez por semana como mucho.
- **Historia del mes**: el mes contado en pantallas a pantalla completa, al estilo de los resúmenes de fin de año de la música. Sale el día 1 y se puede abrir los 10 primeros días del mes.
- **Resumen del año**: el año común en pantallas, como la historia del mes (mes a mes, categoría y sitio estrella, meses dentro del presupuesto…). Sale en Inicio del 15 de diciembre al 31 de enero, con aviso al móvil el 1 de enero, y siempre en Presupuesto → Resúmenes.
- El saldo, la hucha con más movimiento y los 3 últimos movimientos.
- Al abrir la app no salta nada: ni ventanas ni resúmenes automáticos.

**Gastos**
- Importe, fecha, categoría, quién pagó y nota. Reparto con tres opciones: «A medias» (por defecto), «Todo de» uno o «Todo de» la otra persona. Los gastos antiguos con otro porcentaje se conservan tal cual.
- **Saldo** y **reembolsos** (Bizum, transferencia…): solo se anotan, la app no mueve dinero. Confeti al quedar en paz.
- **Reacciones**: un emoji o un comentario corto en cada gasto, que le llega a la pareja.
- **Gasto extraordinario** (en «Reparto y más»): una mudanza, una boda, un viaje grande. Cuenta en el total, el saldo y el presupuesto del mes, pero no en las medias, la previsión, los límites propuestos ni las comparaciones con otros meses.
- **Gastos fijos** semanales, mensuales o anuales, que se apuntan solos cada mañana. Si algo se repite cada mes, la app propone hacerlo fijo.
- **Viajes y eventos**: agrupan los gastos de unas fechas con su total y su saldo.
- **Calendario** del mes: lo gastado cada día en colores, los días sin gastar y los fijos que vienen.
- **Mapa**: dónde os dejáis el dinero. Al apuntar un gasto se guarda dónde estabais (aproximado, si el móvil da permiso) y el mapa lo agrupa por sitios.
- Si los dos editáis el mismo gasto a la vez, al guardar la app enseña qué cambió la otra persona y elegís con qué quedaros.
- **Buscador** por texto, importe y categoría, y **Deshacer** tras borrar.
- **Escanear tickets** con la cámara, desde una foto del carrete o desde el **PDF** de la tienda. Se lee en el propio móvil; la foto no se sube. Antes de guardar, lo que puede estar mal leído sale **en amarillo** con su porqué: el total si no cuadra con los productos, la fecha si falta o es muy antigua, la tienda si no es una conocida y los productos con nombre o precio raros.
- La app **rellena sola** categoría, pagador y reparto según el concepto, y ofrece los **gastos habituales** con un toque.
- **Sin conexión** también se apunta: queda como «Sin subir» y se sube al volver la cobertura. Al guardar, el formulario se cierra al momento y el gasto ya sale en la lista.

**Compra**
- **Lista de la compra compartida** en tiempo real: cantidades, pasillos, recientes, habituales e historial.
- **Terminar compra** (aunque falten cosas por marcar) con el ticket: se apunta como gasto común y se guardan todos los productos del ticket con su precio, también los que no estaban en la lista.
- **Dónde sale más barato**: compara los precios de cada tienda de los últimos 6 meses.

**Presupuesto**
- La **previsión de fin de mes** (desde el día 5, contando los fijos que faltan), con «¿De dónde sale?» para ver qué gastos usa y cuánto fiarse, y la **racha** de meses cumpliendo el presupuesto.
- **Resúmenes**: historia del mes, resumen del mes y del año, evolución y PDF, todo junto en un botón.
- **Retos de pareja** («súper por debajo de 300 €», «una semana sin pedir a domicilio»): uno propone desde «Proponer un reto», el otro acepta y la app va contando.
- Límite mensual por categoría, que se mantiene entre meses, con aviso al 80, 90 o 100 %. La app **propone límites** según lo gastado los últimos 3 meses.
- **Resumen del mes** en pantalla y **en PDF** para descargar: gasto del mes, cada categoría frente al mes anterior y a la media, gráfica de los últimos 6 meses, quién pagó, el saldo y los gastos más grandes. Se hace en el móvil (con [pdf-lib](https://pdf-lib.js.org)) y no se sube a ningún sitio.
- **Huchas** comunes (objetivos de ahorro), que se pueden archivar y recuperar.
- **Gráficos** de los últimos 12 meses, por categoría, por persona y fijos frente a variables.
- **Deseos y caprichos**: cada uno vota cuánto le apetece y lo más votado sube arriba; el capricho más votado es «el elegido» y un deseo se convierte en hucha.

**Personal** (solo lo ve quien lo apunta, ni la pareja)
- Gastos e ingresos propios, fijos personales e **importación del extracto del banco** (Excel de BBVA).
- **Tu coach** (plegado, se abre al tocarlo): nota del mes del 0 al 100, colchón de emergencia y comparación con tu mes normal.
- **Límites por categoría** y **tendencia** con previsión de 3 meses, que también explica con qué meses se calcula y cuándo son pocos datos para fiarse.
- Un gasto o ingreso personal también puede ser **extraordinario**: no cuenta para la tendencia, los límites sugeridos ni el coach.
- **Lo que se repite**: suscripciones con su coste al mes y al año, cobros duplicados, renovaciones anuales, gastos hormiga y un simulador de ahorro. **Ordenar «Otros»** propone la categoría que falta.

**Ajustes**
- **Tu perfil** (color y emoji), invitar a la pareja, nombre del espacio y categorías.
- **Contraseña** (necesaria en iPhone para entrar desde la app instalada; también se puede entrar con el enlace del correo).
- **Avisos en el móvil**: cuando la pareja apunta un gasto o reacciona, cuando un presupuesto llega a su aviso, los retos, los fijos de cada mañana y los resúmenes de la semana (lunes) y del mes (día 1). En iPhone solo con la app instalada.
- **Apuntar al pagar con Apple Pay**: guía para crear el atajo de Cartera en el iPhone.
- **Lo que usáis**: cada uno apaga en su móvil los retos, los deseos, el mapa, las historias o el coach si no los usa. No se borra nada y se vuelven a encender cuando quiera.
- **Instalar en el móvil**, **Lo que la app hace sola**, **Ver novedades** y borrar el espacio o la cuenta.
- **Tus datos**: resumen del mes en PDF (eligiendo el mes), exportar todo (Excel con una hoja por tabla, o JSON), copias de seguridad diarias, historial de cambios de los gastos (con «Recuperar» para lo borrado) y **errores de la app** (lo que ha fallado en el móvil de alguno de los dos en los últimos 90 días).
- **Estado de la app** (solo quien administra la app: la primera persona que entró en el espacio, guardada en `automation.admin_user_id`): versión publicada, migraciones al día, copias (la de cada noche y la semanal de GitHub), el trabajo de cada mañana, errores, avisos de cada uno y uso frente a los planes gratis. Además, cada error nuevo le llega como aviso al móvil (como mucho uno cada 10 minutos; el resto, juntos en el aviso de la mañana), y cada mañana otro si las copias llevan dos noches sin hacerse.

Además: tiempo real entre los dos móviles, tema «Jardín» con modo oscuro automático, animaciones suaves cuando pasa algo, carga por secciones (con buena cobertura se bajan todas al entrar), se instala como app (PWA) y se abre al momento con los datos guardados en el móvil, también sin conexión, y se pone al día por detrás. Moneda: EUR.

## Cómo está hecha

| Pieza | Elección | Por qué |
| --- | --- | --- |
| Interfaz | React + TypeScript + Vite | Web estática, rápida en móvil, se aloja gratis |
| Datos y login | [Supabase](https://supabase.com) (Postgres + Auth + Realtime) | Plan gratuito suficiente para dos personas; seguridad por filas (RLS) |
| Avisos y Apple Pay | Edge Function [`avisar`](supabase/functions/avisar/index.ts) | Manda las notificaciones push y recibe los pagos del atajo |
| Trabajo de cada mañana | `pg_cron` + `pg_net` en Supabase | Apunta fijos y manda avisos aunque nadie abra la app |
| Alojamiento | [Vercel](https://vercel.com) (plan gratuito) | Publica solo cada cambio que llega a `main` |
| Lector de tickets | [Tesseract](https://github.com/naptha/tesseract.js) y [pdf.js](https://mozilla.github.io/pdf.js/) | Se ejecutan en el móvil, sin servicios externos |
| Resumen en PDF | [pdf-lib](https://pdf-lib.js.org) | Dibuja el PDF en el móvil; solo se descarga al pulsar el botón |

La lógica de permisos empieza en [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) y cada migración añade las políticas de sus tablas:

- Un **espacio** (`households`) tiene como máximo **dos miembros** y cada cuenta pertenece a un único espacio.
- Las políticas RLS hacen que cada consulta devuelva solo filas del espacio propio. Lo **personal** (movimientos, fijos y límites personales) solo lo ve su dueño.
- La segunda persona entra por **invitación a su email**. El email invitado se borra en cuanto acepta.
- Solo se guarda un nombre visible por persona; el email vive únicamente en el sistema de login de Supabase.

## Base de datos: migraciones

Cada archivo de [`supabase/migrations/`](supabase/migrations/) se ejecuta **una sola vez y en orden**. Todas están ya aplicadas en el proyecto de producción.

| Archivo | Qué añade | Versión |
| --- | --- | --- |
| `0001_init.sql` | Espacios, miembros, invitaciones, categorías, gastos, reembolsos, presupuestos y RLS | 1.0.0 |
| `0002_reparto_y_tiempo_real.sql` | Reparto por gasto (`owed_cents`) y tiempo real | 1.0.0 |
| `0003_fijos_y_avisos.sql` | Gastos fijos y avisos de presupuesto por categoría | 1.1.0 |
| `0004_personal.sql` | Movimientos personales (solo su dueño) | 1.3.0 |
| `0005_huchas_y_fijos_personales.sql` | Huchas comunes y fijos personales | 1.4.0 |
| `0006_reparto_por_defecto.sql` | Reparto por defecto del espacio | 2.2.0 |
| `0007_lista_compra.sql` | Lista de la compra compartida | 3.0.0 |
| `0008_viajes_y_avisos.sql` | Viajes y eventos, suscripciones y claves de los avisos push | 3.1.0 |
| `0009_compra_y_gastos.sql` | Compra enlazada al gasto y precios por producto | 3.2.0 |
| `0010_automatico.sql` | Trabajo de cada mañana con `pg_cron` y `pg_net` | 3.3.0 |
| `0011_presupuesto_personal.sql` | Límites mensuales personales | 3.6.0 |
| `0012_pagos_apple_pay.sql` | Pagos por confirmar desde Apple Pay y clave de cada persona | 3.9.0 |
| `0013_pareja.sql` | Perfil (color y emoji) y reacciones a los gastos | 3.12.0 |
| `0014_copias_e_historial.sql` | Copias semanales, historial de cambios, retoques del asesor y registro de migraciones | 3.13.0 |
| `0015_errores.sql` | Errores de la app, que se ven en Ajustes → Tus datos | 3.16.0 |
| `0016_retos.sql` | Retos de pareja | 3.20.0 |
| `0017_copias_seguras.sql` | Copias diarias y completas, que sobreviven 30 días a un borrado | 3.22.0 |
| `0018_deseos.sql` | Deseos y caprichos con los votos de cada uno | 3.23.0 |
| `0019_mapa.sql` | Dónde estabais al apuntar cada gasto, para el mapa | 3.30.0 |
| `0020_saldar_y_resumen_anual.sql` | Deja a `avisar` apuntar los avisos de saldar y del resumen del año | 3.31.0 |
| `0021_extraordinarios.sql` | Gastos extraordinarios, fuera de medias y previsiones | 3.34.0 |
| `0022_estado_y_avisos_de_errores.sql` | Aviso al móvil de cada error nuevo y Ajustes → Estado de la app | 3.35.0 |

## Puesta en marcha (desde cero)

1. **Crea un proyecto en Supabase** (plan Free, región UE, por ejemplo Frankfurt o París).
2. En **SQL Editor**, pega y ejecuta, en orden, cada archivo de `supabase/migrations/` (de `0001` a la última, ahora `0022`).
3. Despliega la **Edge Function `avisar`** (**Edge Functions → Deploy a new function**, nombre `avisar`, con el código de [`supabase/functions/avisar/index.ts`](supabase/functions/avisar/index.ts)) y **desactiva Verify JWT** en sus ajustes: la llamada de cada mañana y la del atajo de Apple Pay no llevan sesión, y la propia función comprueba la sesión o la clave. Las claves para firmar los avisos se crean solas la primera vez.
4. En **Authentication → URL Configuration**, pon como *Site URL* la dirección de la app (por ejemplo `https://gastos-xxx.vercel.app`) y añádela también en *Redirect URLs*. Para probar en local, añade `http://localhost:5173`.
5. En **Project Settings → API** copia la *Project URL* y la clave *anon public*.
6. **Despliega en Vercel** importando este repositorio y define estas variables de entorno:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

   La clave *anon* es pública por diseño (va dentro de la web); lo que protege los datos son las políticas RLS. **Nunca** uses la clave `service_role` en la app ni la subas al repositorio.
7. Entra en la app con tu email, crea el espacio y, en **Ajustes**, invita a tu pareja con su email. Pásale el enlace de la web: al entrar con ese email verá la invitación.
8. Cuando ya estéis los dos dentro, en Supabase ve a **Authentication → Sign In / Providers** y desactiva *Allow new users to sign up*. Así nadie más puede ni siquiera crear una cuenta (aunque tampoco podría ver vuestros datos).

> El envío de emails de Supabase en el plan gratuito tiene un límite bajo por hora; para dos personas sobra. Si algún enlace no llega, revisa la carpeta de spam. La app acepta también un código de 6 dígitos del correo, pero solo llega si se configura un servidor de correo propio (**Set up SMTP**) y se editan las plantillas con `{{ .Token }}`.

## Al actualizar la app

Vercel publica solo cada cambio que llega a `main`. Si el cambio trae un archivo nuevo en `supabase/migrations/`, hay que ejecutarlo una vez en Supabase **antes** de fusionar, para que la base de datos ya tenga lo que la nueva versión necesita. Si cambia `supabase/functions/avisar/index.ts`, hay que volver a desplegar la función (manteniendo Verify JWT desactivado).

Las migraciones y el redespliegue de `avisar` los hace el dueño a mano: la migración se pega en el **SQL Editor**, y la función se vuelve a desplegar en **Edge Functions** pegando el archivo nuevo. Claude puede leer la base de datos con el conector de Supabase para comprobar que todo está aplicado, pero no cambiar producción. Ajustes → **Estado de la app** dice si falta alguna migración.

## El trabajo de cada mañana

`0010_automatico.sql` programa con **pg_cron** la función `run_automation()` a las 8:00 UTC: apunta los gastos fijos (comunes y personales) y, con **pg_net**, llama a la función `avisar` con la clave guardada en la tabla `automation` para mandar los avisos del día. La app también apunta los fijos pendientes al abrirse, una sola vez aunque los dos móviles lo hagan a la vez. Ajustes → *Lo que la app hace sola* dice cuándo trabajó por última vez. Para lanzarlo a mano: `select public.run_automation();` en el SQL Editor.

## Apuntar al pagar con Apple Pay

Cada persona crea en su iPhone una automatización de **Atajos** («Cartera» → al pagar) que manda el importe y la tienda a `avisar?pago=CLAVE`. La función guarda el pago en `pending_payments` y avisa al móvil; nada cuenta hasta que se confirma en la app como gasto común o personal. La guía y la dirección con la clave de cada uno están en **Ajustes → Apuntar al pagar con Apple Pay**.

## Versiones

La app sigue versionado semántico (`MAYOR.MENOR.PARCHE`): funciones nuevas suben la versión menor (3.11.0), correcciones la de parche (3.11.1) y los cambios muy grandes la mayor (3.0.0 fue la lista de la compra). Cada versión publicada:

1. Sube `version` en `package.json` (`npm version 3.12.0 --no-git-tag-version`).
2. Añade una entrada al principio de [`src/changelog.ts`](src/changelog.ts) con sus novedades, mejoras y correcciones. La app la muestra en **Ajustes → Ver novedades** y avisa una vez al abrir la versión nueva.

Un test comprueba que ambas versiones coinciden. Los cambios que no tocan la app (como este README) no suben versión.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # y rellena las dos variables
npm run dev                  # http://localhost:5173
```

Pruebas:

```bash
npm test                     # saldo, presupuestos, importes, tickets, extractos, compra, función avisar…
npm run lint                 # revisión del código (ESLint, reglas de los hooks de React)
npm run test:screens         # pruebas de pantallas con Playwright contra un Supabase de mentira
deno check --node-modules-dir=none supabase/functions/avisar/index.ts   # tipos de la función avisar (necesita Deno)
DATABASE_URL=postgres://… scripts/test-db.sh   # migraciones + pruebas de acceso en un Postgres vacío
```

`scripts/test-db.sh` aplica todas las migraciones sobre una imitación mínima del esquema de Supabase (`supabase/tests/00_stub_supabase.sql`) y comprueba, entre otras cosas, que una tercera cuenta no puede ver ni modificar gastos ajenos ni entrar en un espacio lleno, y que lo personal no lo ve la pareja. GitHub Actions ejecuta todo esto y la compilación en cada PR.

## Cómo se calcula el saldo

Cada gasto pagado por una persona hace que la otra le deba su parte: la mitad por defecto o lo que se haya elegido en ese gasto (`owed_cents`). Un reembolso de A a B reduce lo que A debe a B. El cálculo está en [`src/lib/balance.ts`](src/lib/balance.ts) y trabaja en céntimos; solo se redondea al mostrarlo.

## Escaneo de tickets

El lector (Tesseract compilado a WebAssembly y el modelo de español, unos 6 MB) se copia a `public/ocr/` al ejecutar `npm run dev` o `npm run build` (`scripts/copy-ocr.mjs`) y se sirve desde la propia web, sin CDNs externos. Solo se descarga la primera vez que alguien escanea. Antes de leer una foto se recorta el papel del ticket ([`src/lib/ocr.ts`](src/lib/ocr.ts)); los PDF se leen directamente como texto con pdf.js ([`src/lib/pdfText.ts`](src/lib/pdfText.ts)). El texto se interpreta en [`src/lib/receipt.ts`](src/lib/receipt.ts): total, fecha, tienda, categoría y cada producto con su precio (con formatos propios para tiendas como E.Leclerc y Carrefour). [`src/lib/receiptDoubts.ts`](src/lib/receiptDoubts.ts) decide qué conviene revisar antes de guardar (lo que el formulario marca en amarillo).

## Borrado de datos

- **Borrar el espacio**: elimina gastos, reembolsos, presupuestos, categorías, compra, viajes y huchas para los dos. Las cuentas siguen existiendo.
- **Borrar mi cuenta**: elimina tu cuenta, tus datos personales y te saca del espacio. Si eras la última persona, el espacio se borra entero. Si no, la otra persona conserva el historial (tus gastos aparecen como “Cuenta borrada”).

Exporta antes desde **Ajustes → Tus datos** si quieres guardar una copia.

Las copias de seguridad del espacio o de la cuenta borrados se guardan 30 días más (nadie las ve desde la app) por si fue un error, y luego se borran solas.

## Copias de seguridad y cómo recuperar

Hay dos copias, en sitios distintos:

1. **Dentro de Supabase, cada noche** (`run_backup`, migraciones `0014` y `0017`): una foto en JSON de lo común de cada espacio y de lo personal de cada persona, en la tabla `backups`. Se quedan las 14 últimas y la de cada lunes de las 8 últimas semanas. Se descargan desde **Ajustes → Copias de seguridad**.
2. **Fuera de Supabase, cada lunes** ([`.github/workflows/copia.yml`](.github/workflows/copia.yml)): GitHub descarga la base de datos entera con `pg_dump`, comprueba que se carga en un Postgres vacío con las mismas filas y la guarda cifrada 90 días en **Actions → Copia fuera de Supabase → Artifacts**. Necesita los secretos `SUPABASE_DB_URL` (dirección *Session pooler* del botón **Connect** de Supabase, con la contraseña de la base de datos) y `BACKUP_PASSPHRASE` (una frase larga que no se guarda en ningún otro sitio). Se puede lanzar a mano con **Run workflow**.

**Recuperar una copia de GitHub** (si se perdiera el proyecto de Supabase):

```bash
gpg -d copia-AAAA-MM-DD.tar.gz.gpg | tar -xz     # pide la frase BACKUP_PASSPHRASE
# En un proyecto de Supabase nuevo, con su dirección en $DB:
psql "$DB" -f copia/cuentas.sql                  # primero las cuentas
psql "$DB" -f copia/app.sql                      # luego tablas, datos y funciones
```

Después, desplegar `avisar` y volver a programar los trabajos de `0010` y `0017` (sus bloques `cron.schedule`). `copia/filas.txt` dice cuántas filas tenía cada tabla.

**Recuperar desde la tabla `backups`** (algo borrado por error): en el SQL Editor, `select taken_at, data from backups where household_id = '…' order by taken_at desc` da la copia en JSON, y cada tabla se puede volver a meter con `jsonb_populate_recordset`.
