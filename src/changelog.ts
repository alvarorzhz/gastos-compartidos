/**
 * Historial de versiones que se muestra en Ajustes → Novedades.
 *
 * Al publicar una versión nueva: sube "version" en package.json y añade una
 * entrada AL PRINCIPIO de esta lista con la misma versión (hay un test que lo comprueba).
 * Versionado: X.0.0 cambios grandes, 1.X.0 funciones nuevas, 1.0.X correcciones.
 */

export type ChangeKind = 'nuevo' | 'mejora' | 'correccion';

export interface Release {
  version: string;
  date: string; // YYYY-MM-DD
  changes: { kind: ChangeKind; text: string }[];
}

export const APP_VERSION = __APP_VERSION__;

export const CHANGELOG: Release[] = [
  {
    version: '3.36.0',
    date: '2026-12-30',
    changes: [
      { kind: 'nuevo', text: 'Si apuntas un gasto y se queda en Casa (la categoría que sale por defecto) sin que parezca de Casa, la app te lo pregunta al guardar: «¿Seguro que es de Casa? «Restaurante Pili» parece de Restaurantes». Lo cambias de un toque o le dices que sí.' },
      { kind: 'mejora', text: 'La categoría se propone sola con más palabras escritas a mano: «cena», «gasolina», «luz», «médico», «cine»…' },
    ],
  },
  {
    version: '3.35.4',
    date: '2026-12-29',
    changes: [
      { kind: 'correccion', text: 'Si apagas los retos o las historias en Ajustes → Lo que usáis, ya no te llegan sus avisos al móvil.' },
      { kind: 'correccion', text: 'Los retos que propone la app ya no cuentan los gastos extraordinarios: una mudanza no os pone un tope raro el mes siguiente.' },
      { kind: 'correccion', text: 'En el resumen del año, el mes en que empezasteis a usar la app (a medias) ya no sale como «el mes más tranquilo».' },
    ],
  },
  {
    version: '3.35.3',
    date: '2026-12-29',
    changes: [
      { kind: 'correccion', text: 'Tickets con foto: el total ya no sale con cifras de menos (un «53,10» leído como «3,10») cuando los productos suman mucho más.' },
      { kind: 'correccion', text: 'Si los productos no cuadran con el total por una cifra mal leída (un 7 que sale como 1), la app la corrige y te la marca para que la mires.' },
    ],
  },
  {
    version: '3.35.1',
    date: '2026-12-12',
    changes: [
      { kind: 'correccion', text: 'Votar deseos y caprichos ya funciona para los dos: antes salía «No tienes permiso para hacer esto».' },
    ],
  },
  {
    version: '3.35.0',
    date: '2026-12-11',
    changes: [
      { kind: 'nuevo', text: 'Si algo falla en el móvil de alguno de los dos, a quien administra la app le llega un aviso al momento con quién, qué y dónde. Y cada mañana otro si las copias de seguridad llevan dos noches sin hacerse.' },
      { kind: 'nuevo', text: 'Ajustes → Estado de la app (solo para quien la administra): versión publicada, base de datos al día, copias de cada noche y la semanal de fuera, el trabajo de cada mañana, errores, avisos de cada uno y uso frente a los planes gratis, de un vistazo.' },
    ],
  },
  {
    version: '3.34.0',
    date: '2026-12-10',
    changes: [
      { kind: 'nuevo', text: 'Gastos extraordinarios: al apuntar o editar un gasto, en «Reparto y más», márcalo como extraordinario (una mudanza, una boda, un viaje grande). Cuenta en el total y en el saldo como siempre, pero no desvía las medias, la previsión de fin de mes, los límites propuestos ni las comparaciones con otros meses.' },
      { kind: 'nuevo', text: 'En Personal también: un gasto o ingreso extraordinario no cuenta para la tendencia, los límites sugeridos ni el coach.' },
    ],
  },
  {
    version: '3.33.0',
    date: '2026-12-09',
    changes: [
      { kind: 'mejora', text: 'Inicio más ligero: lo del mes, los avisos, el saldo, la hucha y los últimos movimientos. Quién paga y el calendario siguen en Gastos; la previsión, la racha, los retos y en qué se os va, en Presupuesto.' },
      { kind: 'mejora', text: 'Los avisos van en una línea: «3 gastos parecen fijos · Revisar» o «2 categorías al límite · Ver», y se abren al tocarlos.' },
      { kind: 'mejora', text: 'Al abrir la app ya no salta nada: la historia del mes queda en su tarjeta de Inicio y los avisos de presupuesto están en Inicio.' },
      { kind: 'mejora', text: 'Barra de abajo con 4 secciones y el +. Personal y Ajustes se abren tocando tu foto, arriba.' },
      { kind: 'mejora', text: 'Presupuesto más limpio: los resúmenes (historia, resumen del mes y del año, PDF y evolución) van juntos en «Resúmenes», y los límites propuestos salen en una línea.' },
      { kind: 'mejora', text: 'En Personal, el coach sale plegado con tu nota y se abre al tocarlo. Ya no enseña tarjetas vacías.' },
      { kind: 'nuevo', text: 'Ajustes → Lo que usáis: apaga en tu móvil los retos, los deseos, el mapa, las historias o el coach si no los usas. No se borra nada y se vuelven a encender cuando quieras.' },
    ],
  },
  {
    version: '3.32.0',
    date: '2026-12-03',
    changes: [
      { kind: 'mejora', text: 'La app se abre al momento con lo que ya tenía guardado en el móvil y se pone al día por detrás, aunque haya poca cobertura.' },
      { kind: 'mejora', text: 'Guardar un gasto es instantáneo: el formulario se cierra enseguida y el gasto ya sale en la lista, sin esperar a que se recargue todo.' },
      { kind: 'mejora', text: 'Menos espera y menos datos: al volver a la app no se recarga todo si hace menos de un minuto, y cuando tu pareja cambia algo solo se vuelve a leer eso.' },
      { kind: 'mejora', text: 'La app pesa menos al abrirla (Personal, las novedades y la historia del mes se descargan solo al usarlos) y el móvil borra solo los archivos de versiones antiguas.' },
    ],
  },
  {
    version: '3.31.0',
    date: '2026-11-28',
    changes: [
      { kind: 'nuevo', text: 'Aviso para saldar: cuando uno le debe al otro 50 € o más, o lleváis 30 días sin quedar en paz, sale un aviso en Inicio. Con «Ya está saldado» se anota el pago por el saldo entero y volvéis a cero; con «Más tarde» no vuelve a salir en una semana.' },
      { kind: 'nuevo', text: 'Si tenéis activados los avisos en el móvil, también os lo recuerda allí, como mucho una vez por semana.' },
      { kind: 'nuevo', text: 'Resumen del año, contado en pantallas como la historia del mes: cuánto gastasteis en común, el mes más caro y el más tranquilo, la categoría y el sitio estrella, el gasto más gordo, cuántos meses cumplisteis el presupuesto, quién puso el dinero, huchas, compra y viajes.' },
      { kind: 'mejora', text: 'El resumen del año sale en Inicio desde el 15 de diciembre y durante todo enero (el 1 de enero llega un aviso al móvil), y siempre se puede ver en Presupuesto → «Resumen de» y el año.' },
      { kind: 'correccion', text: 'Al anotar lo que os habéis pasado con un saldo de medio céntimo (un gasto impar a medias), ya no queda «0,01 €» pendiente: os quedáis en paz y sale el confeti.' },
    ],
  },
  {
    version: '3.30.0',
    date: '2026-11-23',
    changes: [
      { kind: 'nuevo', text: 'Mapa de vuestros gastos, en Gastos → Mapa: cada gasto es un círculo (más grande cuanto más dinero, del color de quien pagó) y debajo salen vuestros sitios ordenados por lo que os dejáis en cada uno. Se puede ver un mes o todo.' },
      { kind: 'nuevo', text: 'Al apuntar un gasto nuevo se guarda dónde estabais, si el móvil da permiso (lo pregunta la primera vez). Se guarda aproximado, a unos 10 metros. Los fijos y los de Apple Pay no llevan sitio.' },
      { kind: 'mejora', text: 'Las pestañas de Gastos caben enteras aunque ahora sean cuatro.' },
    ],
  },
  {
    version: '3.29.0',
    date: '2026-11-22',
    changes: [
      { kind: 'mejora', text: 'Si los dos editáis el mismo gasto a la vez, ya no se pisa sin avisar: al guardar, la app os enseña qué cambió la otra persona y elegís si guardar lo vuestro encima o quedaros con lo suyo.' },
      { kind: 'mejora', text: 'Si lo cambian o lo borran mientras lo tienes abierto, sale un aviso en el propio gasto. Y si lo borraron, puedes volver a apuntarlo con tus cambios.' },
    ],
  },
  {
    version: '3.28.1',
    date: '2026-11-17',
    changes: [
      { kind: 'mejora', text: 'Si las copias de seguridad de cada noche llevan dos días sin hacerse, la app lo avisa en Inicio y en Ajustes → Copias de seguridad, para que no pase desapercibido.' },
      { kind: 'mejora', text: 'Si falla el lector de tickets, activar los avisos, la dirección de Apple Pay o guardar un gasto sin conexión, queda apuntado en Ajustes → Errores de la app en vez de perderse.' },
      { kind: 'correccion', text: 'Si una parte de los datos (deseos, retos, viajes, reacciones o el presupuesto personal) no se podía cargar, salía vacía como si no hubiera nada. Ahora se quedan los datos de antes y se avisa de que no se ha podido actualizar.' },
      { kind: 'mejora', text: 'Por dentro: más pruebas automáticas en la carga de vuestros datos, la copia en el móvil y el Excel de exportar.' },
    ],
  },
  {
    version: '3.28.0',
    date: '2026-11-16',
    changes: [
      { kind: 'nuevo', text: 'El lector de tickets entiende los tickets de Dia que da su app: reconoce la tienda, saca cada producto con su cantidad y resta los descuentos.' },
      { kind: 'mejora', text: 'Lee mejor los precios difíciles: recupera la coma que se pierde («414€» → 4,14 €) comprobando cantidad × precio, corrige letras confundidas con números («1,2O» → 1,20) y confirma el total con el desglose del IVA.' },
      { kind: 'mejora', text: 'Si un ticket no cuadra, lo repasa diciéndole al lector que es un ticket, y los tickets largos en PDF se leen a más tamaño.' },
      { kind: 'mejora', text: 'Si la cantidad y el precio por unidad no dan el importe de un producto, esa línea sale en amarillo para que la mires.' },
      { kind: 'correccion', text: 'Mercadona: un «RECAMBIO» ya no se confunde con el cambio del efectivo, y los productos que empiezan por un número («40 B.MINI PAPELERA») ya no llevan la cantidad pegada.' },
      { kind: 'correccion', text: 'Un ticket que dice «electrónica» ya no se toma por uno de E.Leclerc.' },
    ],
  },
  {
    version: '3.27.1',
    date: '2026-11-16',
    changes: [
      { kind: 'mejora', text: 'Por dentro: herramientas y librerías al día (Vite 8, React, Supabase y el lector de PDF). No cambia nada de lo que ves, pero la app se prepara más rápido y sigue con soporte.' },
    ],
  },
  {
    version: '3.27.0',
    date: '2026-11-11',
    changes: [
      { kind: 'mejora', text: 'Los retos de pareja solo salen en Inicio cuando hay uno propuesto, en marcha o recién terminado. Para proponer uno nuevo, en Presupuesto tenéis el botón «Proponer un reto».' },
      { kind: 'mejora', text: '«En qué se os va», en Inicio, enseña solo las 3 categorías en las que más gastáis; el resto va junto en «Otras».' },
    ],
  },
  {
    version: '3.26.0',
    date: '2026-11-11',
    changes: [
      { kind: 'mejora', text: 'Inicio más ligero: los últimos movimientos son solo los 2 más recientes (con «Ver todos» para el resto), y ya no salen ni la tarjeta de lo último que apuntó tu pareja ni los caprichos, que siguen en Presupuesto → Deseos.' },
    ],
  },
  {
    version: '3.25.0',
    date: '2026-11-02',
    changes: [
      { kind: 'nuevo', text: 'Resumen del mes en PDF: el gasto del mes, cada categoría con lo del mes anterior y la media, una gráfica de los últimos 6 meses, quién pagó, el saldo y los gastos más grandes. Está en Presupuesto («Resumen en PDF»), en el resumen del mes y en Ajustes → Tus datos, donde puedes elegir el mes. Se hace en el móvil y no se sube a ningún sitio.' },
      { kind: 'mejora', text: 'Al escanear un ticket, lo que puede estar mal leído sale en amarillo con su porqué: el total si no cuadra con los productos, la fecha si no se ha leído o es muy antigua, la tienda si no es una conocida y los productos con nombre o precio raros. El aviso se quita al tocar el campo.' },
      { kind: 'mejora', text: 'Las previsiones se explican: en Inicio y en Personal → Tendencia dicen si hay pocos datos todavía, si son orientativas o bastante fiables, y con «¿De dónde sale?» ves qué gastos y meses usan, qué suponen y por qué podrían fallar.' },
    ],
  },
  {
    version: '3.24.0',
    date: '2026-11-02',
    changes: [
      { kind: 'mejora', text: 'Lo que acabáis de apuntar (tú o tu pareja) entra en la lista con un brillo suave que se apaga enseguida, para que veas dónde ha caído.' },
      { kind: 'mejora', text: 'Al borrar un gasto, la fila se desvanece y el resto sube despacio a su sitio, sin saltos. Lo mismo al votar caprichos: cada uno se desliza a su puesto.' },
      { kind: 'mejora', text: 'El saldo y lo que os queda del presupuesto se mueven hasta la cifra nueva cuando cambian, en vez de cambiar de golpe.' },
      { kind: 'mejora', text: 'Cuando una categoría del presupuesto se pasa del límite, su barra hace un pequeño temblor la primera vez que la ves, y luego se queda quieta.' },
      { kind: 'mejora', text: 'Confeti al quedar en paz también cuando es tu pareja quien anota lo que os habéis pasado, estés en la pantalla que estés.' },
      { kind: 'mejora', text: 'Al cambiar de mes (Inicio, Gastos, Calendario, Presupuesto, Personal), la pantalla se desliza hacia ese lado.' },
      { kind: 'mejora', text: 'En los caprichos, tu voto da un saltito, y cuando hay un elegido nuevo sube a su sitio y le cae una corona 👑.' },
    ],
  },
  {
    version: '3.23.0',
    date: '2026-11-02',
    changes: [
      { kind: 'mejora', text: 'Inicio renovado, con aire de iPhone: lo del mes arriba con un anillo del presupuesto, lo que pide algo (lo último de tu pareja, avisos, repetidos…) justo debajo, y una rejilla de widgets con el saldo, la hucha, quién paga, los caprichos y el calendario.' },
      { kind: 'mejora', text: '«En qué se os va» es ahora una barra de colores, como la del almacenamiento del iPhone, con el porcentaje de cada categoría. Y los retos, si no hay ninguno en marcha, ocupan una sola fila.' },
      { kind: 'nuevo', text: 'Gastos → Calendario: el mes día a día, con más color cuanto más gastasteis. Toca un día para ver sus gastos. También salen los fijos que están por llegar, los días sin gastar y el día que más.' },
      { kind: 'nuevo', text: 'Presupuesto → Deseos: dos listas, caprichos y deseos. Cada uno vota cuánto le apetece (Paso, Vale, Mucho o ¡Top!) y lo más votado por los dos sube arriba. El capricho más votado es «el elegido»: con «¡Nos lo damos!» se apunta el gasto y se marca como cumplido.' },
      { kind: 'nuevo', text: 'Un deseo (un sofá, un viaje…) se convierte en hucha con un toque, y veis en la lista cuánto lleváis ahorrado para él.' },
    ],
  },
  {
    version: '3.22.0',
    date: '2026-11-01',
    changes: [
      { kind: 'mejora', text: 'Copias de seguridad cada noche en vez de cada lunes: se quedan las de las dos últimas semanas y la de cada lunes de los dos últimos meses.' },
      { kind: 'mejora', text: 'Las copias ahora también guardan los retos, el historial de cambios y los pagos de Apple Pay sin confirmar.' },
      { kind: 'mejora', text: 'Si se borra el espacio o una cuenta, sus copias se guardan 30 días más por si fue un error, y luego se borran solas.' },
      { kind: 'nuevo', text: 'Copia semanal cifrada fuera de Supabase (en GitHub), por si algún día se pierde todo el servidor.' },
      { kind: 'mejora', text: 'La web pide al navegador más protecciones: no se puede meter dentro de otra página y solo carga código de la propia app.' },
    ],
  },
  {
    version: '3.21.0',
    date: '2026-11-01',
    changes: [
      { kind: 'nuevo', text: 'Personal → Tu coach: nota del mes del 0 al 100 según lo que ahorras, cuánto se llevan los fijos, si cumples tus límites y tu colchón, con 3 consejos concretos para mejorarla.' },
      { kind: 'nuevo', text: 'Colchón de emergencia: con lo que te ha sobrado en los meses anteriores, la app calcula cuántos meses aguantarías sin ingresos y cuánto apartar para llegar a 3.' },
      { kind: 'nuevo', text: 'Comparado con tu mes normal: si gastas más o menos que de costumbre (a mitad de mes, comparado con lo que solías llevar a ese día), frente a hace un año y en qué categorías se nota.' },
    ],
  },
  {
    version: '3.20.0',
    date: '2026-10-29',
    changes: [
      { kind: 'nuevo', text: 'Retos de pareja: uno propone un reto («este mes, súper por debajo de 300 €», «una semana sin pedir a domicilio», «meter 100 € en la hucha») y el otro lo acepta. La app va contando cómo vais con lo que apuntáis, sin marcar nada.' },
      { kind: 'nuevo', text: 'La app os sugiere retos con vuestros datos: la categoría en la que os pasasteis el mes pasado, lo que pedís a domicilio o la hucha a la que más le falta.' },
      { kind: 'nuevo', text: 'Si tenéis los avisos puestos, os llega uno cuando el otro propone o acepta un reto, a mitad de reto y al terminar. Y si lo conseguís, hay fiesta en Inicio 🏆' },
    ],
  },
  {
    version: '3.19.0',
    date: '2026-10-29',
    changes: [
      { kind: 'nuevo', text: '¿Gasto repetido? Si un mismo pago se apunta dos veces (con Apple Pay y luego con el ticket, o cada uno por su lado), Inicio os lo enseña y podéis unirlo en uno con un toque, o decir que no son el mismo.' },
      { kind: 'nuevo', text: 'Límites a vuestra medida: en Presupuesto, la app propone límites por categoría según lo que habéis gastado de verdad los últimos 3 meses. Los podéis poner uno a uno o todos a la vez.' },
      { kind: 'mejora', text: 'La app abre más rápido: al entrar solo se descarga Inicio. Con buena cobertura el resto se baja enseguida por detrás, y con poca cada sección se baja al abrirla.' },
    ],
  },
  {
    version: '3.18.0',
    date: '2026-10-28',
    changes: [
      { kind: 'nuevo', text: 'La app se mueve más: al cambiar de sección las tarjetas y las filas aparecen una detrás de otra, las cifras grandes suben hasta su importe y las barras del presupuesto y los gráficos se llenan solas.' },
      { kind: 'mejora', text: 'Pequeños detalles al tocar: el icono de la sección salta, el + gira, la pastilla de las opciones se desliza, al marcar algo de la compra la palomita se dibuja, y los avisos breves y la racha 🔥 tienen su propia animación.' },
      { kind: 'mejora', text: 'Si en el móvil tienes activado «Reducir movimiento», la app respeta esa opción y lo enseña todo sin animar.' },
    ],
  },
  {
    version: '3.17.1',
    date: '2026-10-28',
    changes: [
      { kind: 'correccion', text: 'Los tickets de Carrefour (en PDF o en foto) ya se leen producto a producto: el precio va debajo del nombre, las cantidades como «2 x ( 1,99 )» y los descuentos del 3x2 o la 2ª unidad. Antes solo salía el total.' },
    ],
  },
  {
    version: '3.17.0',
    date: '2026-10-28',
    changes: [
      { kind: 'nuevo', text: 'Al escanear el ticket de la compra se guardan todos los productos con su precio: los que estaban en la lista se emparejan y los que no, se añaden nuevos. Antes de guardar puedes revisarlos, cambiarles el nombre o quitar los que no quieras.' },
      { kind: 'nuevo', text: 'También al apuntar un gasto con el botón +: si escaneas un ticket del súper, la app te propone guardar sus productos en la compra con su precio.' },
      { kind: 'mejora', text: 'Con esos precios, la app calcula mejor cuánto costará la próxima lista y en qué súper sale más barato cada cosa.' },
    ],
  },
  {
    version: '3.16.0',
    date: '2026-10-28',
    changes: [
      { kind: 'nuevo', text: 'Errores de la app: si algo falla en el móvil de alguno de los dos, se apunta y lo veis en Ajustes → Tus datos → Errores de la app. Así se puede arreglar aunque nadie se acuerde de contarlo.' },
      { kind: 'mejora', text: 'Si una pantalla falla al abrirse, ya no se queda en blanco: te lo explica y puedes volver a cargar la app.' },
      { kind: 'mejora', text: 'Más pruebas automáticas antes de cada versión: los avisos al móvil, los gastos apuntados sin conexión, saldar, presupuestos, viajes, Personal y terminar la compra.' },
    ],
  },
  {
    version: '3.15.0',
    date: '2026-10-27',
    changes: [
      { kind: 'nuevo', text: 'Tema «Jardín»: verde helecho, terracota y caléndula, en claro y en oscuro. El icono de la app también cambia (en el móvil se ve nuevo al volver a instalarla).' },
      { kind: 'mejora', text: 'Ajustes ordenado en cuatro apartados: Vosotros, Avisos y automático, Tus datos y Cuenta. La contraseña está ahora en Ajustes → Cuenta.' },
      { kind: 'mejora', text: 'La barra de abajo se lee mejor: letra más grande y más oscura, y «Presupuesto» se llama «Plan» en el móvil.' },
      { kind: 'mejora', text: 'Presupuesto sin poner: en vez de una raya ves lo que lleváis gastado este mes.' },
      { kind: 'mejora', text: 'Lo importante destaca más: el cambio de mes y el aviso de lo último que apuntó tu pareja van más discretos.' },
      { kind: 'mejora', text: 'Si tu pareja no había elegido color, ahora sale en terracota. Cada uno puede cambiarlo en Ajustes → Vosotros → Tu perfil.' },
      { kind: 'correccion', text: 'Inicio ya no deja un hueco de más entre «Lo que lleváis este mes» y el saldo.' },
      { kind: 'correccion', text: 'En Personal, un mes sin gastos ya no sale como «−0,00 €» en rojo.' },
      { kind: 'correccion', text: 'Textos que se cortaban: el buscador de gastos y los nombres largos de categoría al apuntar un gasto (como «Supermercado»).' },
      { kind: 'correccion', text: 'La pantalla de entrar ya no promete un código que no llega, y el botón no sale apagado: si falta el email, te lo dice.' },
      { kind: 'correccion', text: '«Gastos fijos» y «Fijos» ya no enseñan un 0 cuando no hay ninguno.' },
    ],
  },
  {
    version: '3.14.0',
    date: '2026-10-25',
    changes: [
      { kind: 'mejora', text: 'Reparto más fácil: al apuntar un gasto eliges «A medias», «Todo de» ti o «Todo de» tu pareja, con vuestros nombres. Se acabaron los porcentajes.' },
      { kind: 'mejora', text: 'Los gastos nuevos empiezan siempre a medias, también los del extracto del banco y los de terminar un viaje. El reparto por defecto de Ajustes desaparece.' },
      { kind: 'mejora', text: 'Los gastos antiguos con otro reparto (por ejemplo 60/40) siguen igual y se ven bien; al editarlos se quedan así salvo que elijas otra opción.' },
    ],
  },
  {
    version: '3.13.0',
    date: '2026-10-24',
    changes: [
      { kind: 'nuevo', text: 'Copias de seguridad (Ajustes → Copias de seguridad): cada lunes se guarda una copia de todo y se quedan las 8 últimas. Puedes descargarlas cuando quieras; lo personal solo lo ve su dueño.' },
      { kind: 'nuevo', text: 'Historial de cambios (Ajustes → Historial de cambios): quién apuntó, cambió o borró cada gasto y cuándo, con lo que cambió. Un gasto borrado se recupera con «Recuperar».' },
      { kind: 'mejora', text: 'Base de datos más segura y más rápida: los permisos se comprueban una vez por consulta y no por cada gasto, y hay índices nuevos.' },
      { kind: 'mejora', text: 'Antes de publicar cada cambio, un robot abre la app en un móvil simulado y comprueba que todas las secciones funcionan, que se puede apuntar un gasto y añadir a la compra.' },
    ],
  },
  {
    version: '3.12.0',
    date: '2026-10-24',
    changes: [
      { kind: 'nuevo', text: 'Tu perfil (Ajustes → Tu perfil): elige tu color y, si quieres, un emoji en vez de tu inicial. Se ve en tus gastos, en el saldo, en las huchas y en los gráficos.' },
      { kind: 'nuevo', text: 'Reacciones: abre un gasto y mándale a tu pareja un ❤️ 😋 😂 🙈 😱 👏 o un comentario corto. Le llega un aviso y se ve en la lista de gastos.' },
      { kind: 'nuevo', text: 'Inicio os saluda («Buenas tardes, Álvaro», con vuestras caras) y enseña lo último que ha hecho tu pareja, con un 🤍 para mandarle un corazón al momento.' },
      { kind: 'nuevo', text: 'Vuestra hucha en Inicio: cuánto lleva y lo que ha puesto cada uno, con una barra de dos colores.' },
      { kind: 'nuevo', text: 'Celebraciones: confeti al quedar en paz y al empezar un mes después de cumplir el presupuesto, y la racha de meses seguidos cumpliéndolo.' },
      { kind: 'mejora', text: 'En cada gasto se ve la cara de quien lo pagó sobre su icono, y al apuntar uno eliges «Yo» o tu pareja con vuestras caras.' },
      { kind: 'mejora', text: 'El saldo ya no habla de deudas: «Para quedar en paz, Marta te pasa 24,00 €», sin rojos ni verdes, y en cada gasto «Tu parte» o «Parte de Marta».' },
      { kind: 'mejora', text: 'Textos más cercanos: «Vais bien», «Vais justos» y avisos en euros («Ojo con Casa: os quedan 78,00 €») en vez de porcentajes.' },
    ],
  },
  {
    version: '3.11.0',
    date: '2026-10-23',
    changes: [
      { kind: 'nuevo', text: 'Tickets en PDF: debajo de «Escanear ticket» está «o elegir una foto o el ticket en PDF». El PDF que te da la tienda (por ejemplo, el de la app de E.Leclerc) se lee perfecto: todos los productos con su precio, el total y la fecha, al momento.' },
      { kind: 'mejora', text: 'También puedes elegir una foto que ya tengas en el carrete en vez de hacerla en ese momento.' },
    ],
  },
  {
    version: '3.10.0',
    date: '2026-10-22',
    changes: [
      { kind: 'mejora', text: '«Terminar compra» ya no espera a que esté todo marcado: el botón está siempre arriba, en la lista, aunque queden productos. Escanea el ticket y lo que no hayáis comprado se queda en la lista para la próxima.' },
      { kind: 'nuevo', text: 'Al terminar la compra puedes tocar lo que también cogisteis sin marcarlo, y lo que aparece en el ticket se marca solo como comprado.' },
    ],
  },
  {
    version: '3.9.2',
    date: '2026-10-22',
    changes: [
      { kind: 'mejora', text: 'Guía del atajo de Apple Pay (Ajustes) puesta al día con el iPhone actual: ya no hay «automatización en blanco», y hay que elegir el tipo «Transacción» en «Entrada del atajo» para poder marcar Importe y Comercio.' },
    ],
  },
  {
    version: '3.9.1',
    date: '2026-10-22',
    changes: [
      { kind: 'correccion', text: 'Escanear tickets: antes de leer, la app recorta el ticket de la foto. La mesa o la encimera de alrededor se leía como letras y estropeaba todo el ticket.' },
      { kind: 'correccion', text: 'Los tickets de E.Leclerc se leen bien: la tienda (categoría Supermercado), la fecha, el total, las secciones «>>», las cantidades como «12 X 0.30€» y la columna del IVA, que ya no se confunde con el precio.' },
      { kind: 'correccion', text: 'Ya no se cuelan como productos el pago con tarjeta, la tabla del IVA ni el bono de regalo del final del ticket, y una fecha escrita como 2026-10-22 ya no se lee al revés.' },
    ],
  },
  {
    version: '3.9.0',
    date: '2026-10-21',
    changes: [
      { kind: 'nuevo', text: 'Apuntar al pagar con Apple Pay: con un atajo del iPhone, cada vez que pagas con el móvil el importe y la tienda llegan solos a la app. Te llega un aviso, lo tocas, eliges si es común o personal y lo guardas.' },
      { kind: 'nuevo', text: 'Si no tocas el aviso, el pago te espera en Inicio, en «Pagos por confirmar». No cuenta en ningún sitio hasta que lo apuntes, y lo puedes descartar.' },
      { kind: 'mejora', text: 'El gasto llega con la fecha del pago y con la categoría, quién paga y el reparto de otras veces en esa tienda. En los personales, la categoría de la última vez.' },
      { kind: 'nuevo', text: 'En Ajustes → «Apuntar al pagar con Apple Pay» está la guía paso a paso para crear el atajo, tu dirección para copiarla y si ya está funcionando. Cada uno lo configura en su iPhone.' },
    ],
  },
  {
    version: '3.8.0',
    date: '2026-10-21',
    changes: [
      { kind: 'nuevo', text: 'Historia del mes: vuestro mes contado en pantallas a pantalla completa, como los resúmenes de fin de año de la música. Cuánto gastasteis y cómo va frente a los meses anteriores, la categoría estrella, el sitio al que más fuisteis («9 veces en Mercadona»), vuestro día de gastar, el gasto más gordo, el presupuesto, quién puso el dinero, las huchas, la lista de la compra, los viajes y los días sin gastar.' },
      { kind: 'nuevo', text: 'Se pasa sola; toca a la derecha para avanzar o a la izquierda para volver, mantén el dedo para pararla y desliza hacia abajo para cerrarla. Cada pantalla sale solo si hay algo que contar, y lo de Personal no aparece (es privado de cada uno).' },
      { kind: 'mejora', text: 'El día 1 de cada mes, la historia del mes anterior sustituye al resumen que salía al entrar; al final tenéis «Ver en cifras» con el resumen de siempre. También se puede abrir desde Inicio los 10 primeros días del mes (o al mirar un mes pasado) y desde Presupuesto → Historia del mes, también la del mes en curso hasta hoy.' },
    ],
  },
  {
    version: '3.7.1',
    date: '2026-10-21',
    changes: [
      { kind: 'mejora', text: 'Pantalla de carga nueva: al abrir la app sale el logo con una animación (los dos aros se juntan y aparece el €), el nombre y una barra de progreso, en modo claro y oscuro.' },
      { kind: 'mejora', text: 'Se ve al instante, sin el pantallazo en blanco de antes, y pasa a la app con un fundido suave. Si la conexión va lenta, avisa de que está tardando más de lo normal.' },
    ],
  },
  {
    version: '3.7.0',
    date: '2026-10-20',
    changes: [
      { kind: 'nuevo', text: 'Dónde sale más barato: con los precios de los tickets, cada producto de la lista te dice si en otra tienda os salió más barato que donde lo comprasteis la última vez, y cuánto os ahorraríais.' },
      { kind: 'nuevo', text: 'Arriba de la lista sale en qué tienda os saldría más barata la compra de hoy, y en «Comparar precios por tienda» ves lo que costó cada producto en cada súper.' },
      { kind: 'mejora', text: 'Se comparan los últimos precios de cada tienda de los 6 últimos meses, con la misma medida (no mezcla un kilo con un paquete). La tienda es la del gasto de la compra, así que conviene escanear el ticket al terminar.' },
    ],
  },
  {
    version: '3.6.0',
    date: '2026-10-20',
    changes: [
      { kind: 'nuevo', text: 'Presupuesto personal: en Personal → «En qué has gastado» → Límites, pon cuánto quieres gastar al mes en cada categoría (el súper, comer fuera…). La app te propone tu media de los últimos meses. Vale todos los meses hasta que lo cambies, y solo lo ves tú.' },
      { kind: 'nuevo', text: 'Cada categoría con límite enseña su barra (verde, naranja al acercarte y roja al pasarte) y arriba sale un aviso cuando llegas al 90 % o te pasas.' },
      { kind: 'nuevo', text: 'Tendencia: gráfica de tus ingresos y gastos de los últimos 6 meses con la previsión de los 3 siguientes, y cuánto te quedaría al mes si sigues así. También por categoría, frente a su límite. Es una previsión con tus meses completos, no un dato seguro.' },
    ],
  },
  {
    version: '3.5.0',
    date: '2026-10-20',
    changes: [
      { kind: 'nuevo', text: 'Categorías personales nuevas: Supermercado, Electrónica, Compras online y Casa.' },
      { kind: 'nuevo', text: 'Ordenar «Otros»: en Personal, la app avisa de los gastos en «Otros» que parecen de otra categoría (Mercadona → Supermercado, Media Markt → Electrónica, Amazon → Compras online…). Los revisas, desmarcas o cambias lo que quieras y se pasan con un toque. Si ya elegiste una categoría para el mismo concepto, propone esa.' },
      { kind: 'mejora', text: 'Al importar el extracto, los gastos personales ya llegan con estas categorías, y se reconocen más tiendas y restaurantes (asadores, terrazas, perfumerías, apuestas).' },
      { kind: 'correccion', text: 'Al importar, «Consumiciones…» ya no se toma por el supermercado Consum.' },
    ],
  },
  {
    version: '3.4.1',
    date: '2026-10-19',
    changes: [
      { kind: 'correccion', text: '«Lo que se repite» ya no confunde la compra del súper ni los cobros de una sola tienda con una suscripción, y las aportaciones a fondos de inversión ya no salen como comisión del banco.' },
      { kind: 'mejora', text: 'Gastos hormiga: también salen los que empezaron hace poco (por ejemplo, la máquina de la oficina) y los que se repiten una vez al mes o más. El cálculo del año cuenta desde la primera vez que aparece cada uno.' },
      { kind: 'mejora', text: 'Los Bizums a una persona y las retenciones del banco salen marcados «Revisar»: no son suscripciones.' },
    ],
  },
  {
    version: '3.4.0',
    date: '2026-10-19',
    changes: [
      { kind: 'nuevo', text: 'Personal → «Lo que se repite»: la app busca en lo que tienes apuntado (también lo importado del banco) las suscripciones y pagos que se repiten, y te dice cuánto cuesta cada uno al mes y al año según sus últimos cobros, y el total.' },
      { kind: 'nuevo', text: 'Avisos con su fecha e importe: cobros duplicados, cobros anuales que se renuevan solos, pruebas que han pasado a ser de pago y comisiones del banco.' },
      { kind: 'nuevo', text: 'Gastos hormiga: lo pequeño (hasta 10 €) que se repite mucho, como el café, y cuánto suma al año a este ritmo.' },
      { kind: 'nuevo', text: 'Simulador: marca las suscripciones o gastos hormiga que dejarías y te dice cuánto ahorras al mes y al año.' },
      { kind: 'mejora', text: 'La app no da nada por hecho: lo que no está claro (por ejemplo, un pago que solo ha salido dos veces) sale marcado «Revisar» y no se suma al total.' },
    ],
  },
  {
    version: '3.3.0',
    date: '2026-10-18',
    changes: [
      { kind: 'nuevo', text: 'La app rellena sola el gasto: al escribir el concepto (por ejemplo «Mercadona»), pone la categoría, quién suele pagarlo y el reparto como otras veces. Si nunca lo habíais apuntado, reconoce la tienda por su nombre. Lo que elijas a mano no lo vuelve a cambiar.' },
      { kind: 'nuevo', text: '«Esto parece un gasto fijo»: si apuntáis algo cada mes con un importe parecido (Netflix, la luz, el gimnasio), también al importar el extracto del banco, la app propone hacerlo fijo con un toque.' },
      { kind: 'nuevo', text: 'Los gastos fijos se apuntan solos cada mañana, aunque nadie abra la app, y os llega un aviso al móvil con lo que se ha apuntado.' },
      { kind: 'nuevo', text: 'Resúmenes en el móvil: cada lunes, lo que gastasteis la semana anterior; cada día 1, cómo fue el mes frente al presupuesto y cómo queda el saldo entre los dos. Se pueden quitar en Ajustes → Avisos en el móvil.' },
      { kind: 'mejora', text: 'Ajustes → «Lo que la app hace sola» explica qué hace cada mañana y si está funcionando.' },
    ],
  },
  {
    version: '3.2.0',
    date: '2026-10-17',
    changes: [
      { kind: 'nuevo', text: 'La compra se apunta sola como gasto: al pulsar «Terminar compra», escanea el ticket y la app rellena el total, la tienda y la fecha. Elige quién ha pagado y se guarda como gasto común con el reparto de siempre. Si no era una compra común, pulsa «Sin gasto».' },
      { kind: 'nuevo', text: 'Lo que costó cada producto: al escanear el ticket, la app empareja cada producto comprado con su línea del ticket. Si alguno no cuadra, eliges su línea; también puedes escribir el precio a mano.' },
      { kind: 'nuevo', text: 'La app recuerda los precios y cómo se llama cada producto en el ticket, así la próxima vez los empareja sola.' },
      { kind: 'nuevo', text: 'Cuánto costará la lista antes de ir: arriba sale «Unos 42 €» con los productos sin precio, y cuánto os queda del presupuesto del súper este mes. Cada producto enseña lo que costó la última vez.' },
      { kind: 'nuevo', text: 'Al abrir el gasto de una compra ves lo que se compró y lo que costó cada cosa. En el historial de la compra también salen los precios.' },
      { kind: 'mejora', text: 'El lector de tickets lee mejor las fotos difíciles: si la suma de los productos no cuadra con el total, vuelve a leer la foto de otra forma y se queda con la mejor lectura. Reconoce HiperDino, SuperDino y Spar, y Mercadona o Alcampo aunque no se lea el logotipo.' },
    ],
  },
  {
    version: '3.1.1',
    date: '2026-10-16',
    changes: [
      { kind: 'correccion', text: 'En iPhone ya se puede entrar en la app instalada: el enlace del correo siempre abría Safari. Crea una contraseña en Ajustes → Contraseña y entra con tu email y esa contraseña desde la app.' },
    ],
  },
  {
    version: '3.1.0',
    date: '2026-10-16',
    changes: [
      { kind: 'nuevo', text: 'Viajes y eventos: en Gastos → Viajes, crea uno con sus fechas (un viaje, una boda, una mudanza). Mientras dure, los gastos nuevos se apuntan en él solos, y ves su total, quién pagó qué y el saldo del viaje.' },
      { kind: 'nuevo', text: 'Avisos en el móvil: en Ajustes → Avisos en el móvil, el móvil te avisa cuando tu pareja apunta un gasto y cuando un presupuesto llega a su aviso, aunque la app esté cerrada. En iPhone hace falta tener la app instalada.' },
      { kind: 'nuevo', text: 'Sin cobertura también se puede apuntar: el gasto se guarda en el móvil con la marca «Sin subir» y se sube solo al volver la conexión. Y la app se abre sin conexión con los datos de la última vez.' },
      { kind: 'nuevo', text: 'Gastos habituales: al añadir un gasto salen los que más repetís (el café, la gasolina…). Un toque lo rellena todo como la última vez.' },
      { kind: 'correccion', text: 'El saldo ya sale igual en los dos móviles con importes impares a medias (antes uno veía 6,18 € y el otro 6,17 €).' },
      { kind: 'correccion', text: 'Al escanear un ticket sin «Total», la fecha con puntos (16.10.2026) ya no se toma por el importe.' },
      { kind: 'correccion', text: 'Los porcentajes del reparto se ven bien (29,3 % en vez de 29.299999999999997 %).' },
      { kind: 'correccion', text: 'Inicio y Presupuesto ya no dicen que os habéis pasado por gastos de categorías sin presupuesto: solo cuenta lo de las categorías con límite.' },
      { kind: 'correccion', text: 'El mes que estás mirando se mantiene al cambiar de pantalla, y en Gastos no se borra lo que estabas buscando.' },
    ],
  },
  {
    version: '3.0.1',
    date: '2026-10-14',
    changes: [
      { kind: 'mejora', text: 'Barra de abajo simétrica: tres secciones a cada lado del botón +. Ajustes pasa de la rueda de arriba a la barra, al final.' },
    ],
  },
  {
    version: '3.0.0',
    date: '2026-10-14',
    changes: [
      { kind: 'nuevo', text: 'Lista de la compra compartida, en la nueva sección Compra de la barra de abajo. Los dos veis y cambiáis la misma lista, y lo que hace uno le aparece al otro al momento.' },
      { kind: 'nuevo', text: 'Añadir es rápido: escribe «Leche» y pulsa Intro. También entiende «2 leche», «1,5 kg patatas» o «leche x6», y elige la categoría sola (si la cambias, la recuerda para la próxima vez).' },
      { kind: 'nuevo', text: 'Un toque marca un producto como comprado, con unos segundos para Deshacer. Arriba ves cuántos quedan y cuántos lleváis. Lo comprado no se borra: queda en «Comprados» y en el historial.' },
      { kind: 'nuevo', text: 'Recientes y habituales: lo que más compráis y lo último que comprasteis, para volver a apuntarlo con un toque y la misma cantidad.' },
      { kind: 'nuevo', text: 'Si apuntas algo que ya está en la lista, la app pregunta si sumar la cantidad, editarlo o añadirlo aparte.' },
      { kind: 'nuevo', text: 'Vista por pasillos (agrupada por categorías), buscador, cantidades con unidad (kg, g, litros, paquetes…), marca de importante, historial y «Terminar compra» para empezar la siguiente lista sin perder nada.' },
      { kind: 'mejora', text: 'Si falla la conexión, lo que apuntes no se pierde: se queda en la lista con un botón para reintentar y se guarda solo al volver la conexión.' },
    ],
  },
  {
    version: '2.2.0',
    date: '2026-10-14',
    changes: [
      { kind: 'nuevo', text: 'Previsión en Inicio: a partir del día 5, la app calcula en cuánto acabaréis el mes a este ritmo (contando los gastos fijos que faltan) y si os sobrará o os pasaréis del presupuesto.' },
      { kind: 'nuevo', text: 'Reparto por defecto: en Ajustes podéis elegir otro reparto distinto de a medias (por ejemplo 60/40) para todos los gastos nuevos. Se puede seguir cambiando en cada gasto, y los ya apuntados no cambian.' },
      { kind: 'mejora', text: 'Exportar a Excel con una hoja para cada cosa: gastos, reembolsos, presupuestos mes a mes, huchas, sus movimientos y tus movimientos personales.' },
      { kind: 'correccion', text: 'Tocar el nombre del espacio en Ajustes ya no deshace el cambio que hizo tu pareja.' },
      { kind: 'correccion', text: 'Los errores salen en castellano y explicados (por ejemplo, sin conexión o una categoría con un nombre repetido).' },
      { kind: 'correccion', text: 'El buscador encuentra importes escritos con punto, como 12.50 o 1.200.' },
      { kind: 'correccion', text: 'Si la app se queda abierta y vuelves a ella otro mes, ya enseña el mes nuevo.' },
    ],
  },
  {
    version: '2.1.0',
    date: '2026-10-14',
    changes: [
      { kind: 'nuevo', text: 'Presupuestos que se mantienen: el límite que pongas a una categoría sigue valiendo los meses siguientes hasta que lo cambies. Ya no hace falta copiarlo cada mes.' },
      { kind: 'nuevo', text: 'Deshacer al borrar: al borrar un gasto, un reembolso, una aportación a una hucha o un movimiento personal, tienes unos segundos para tocar Deshacer.' },
      { kind: 'nuevo', text: 'Huchas archivadas: las huchas que archives quedan en Presupuesto → Huchas archivadas, donde puedes ver sus movimientos y recuperarlas.' },
      { kind: 'correccion', text: 'Sin límite de gastos: antes, a partir de 1.000 gastos los más antiguos dejaban de cargarse y el saldo podía salir mal. Ahora se cargan todos.' },
      { kind: 'correccion', text: 'Los importes con punto de miles, como 1.200, ya se aceptan.' },
      { kind: 'correccion', text: 'Si al volver a la app falla la conexión, ya no se pierde lo que estabas escribiendo: sigues viendo los datos y sale un aviso para reintentar.' },
      { kind: 'correccion', text: 'El día de "Lo apuntó…" salía con un día de menos en los gastos apuntados de madrugada.' },
    ],
  },
  {
    version: '2.0.0',
    date: '2026-10-13',
    changes: [
      { kind: 'nuevo', text: 'Diseño nuevo en toda la app: más limpio, más cómodo en el móvil y con el mismo aspecto en todas las pantallas. Tus datos y cómo funciona todo siguen igual.' },
      { kind: 'nuevo', text: 'Pantalla de Inicio: de un vistazo, cuánto lleváis gastado este mes, cuánto presupuesto os queda, si vais dentro, el saldo entre los dos, los últimos gastos y en qué se os va el dinero.' },
      { kind: 'mejora', text: 'Botón central + en la barra de abajo para añadir un gasto desde cualquier sitio. El formulario tiene el importe en grande, las categorías con icono para elegir de un toque, botones de Hoy y Ayer, y el botón de guardar siempre a la vista.' },
      { kind: 'mejora', text: 'Nueva navegación: Inicio, Gastos (movimientos y saldo), Presupuesto (presupuesto y gráficos) y Personal. Ajustes está arriba a la derecha.' },
      { kind: 'mejora', text: 'Los gastos se agrupan por día, cada categoría tiene su icono y color, se ve quién pagó y quién lo apuntó, y se puede filtrar también por quién pagó.' },
      { kind: 'mejora', text: 'Presupuesto más claro: lo que queda, lo gastado y el porcentaje arriba, y cada categoría con su barra. Tocando una categoría se cambia el límite y el aviso.' },
      { kind: 'mejora', text: 'Mensajes de confirmación al guardar o borrar, ventanas propias para confirmar en lugar de las del navegador, y tema oscuro si el móvil lo usa.' },
      { kind: 'mejora', text: 'Más accesible: mejor contraste, botones más grandes, uso con teclado y animaciones que respetan la opción de reducir movimiento.' },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-10-13',
    changes: [
      { kind: 'nuevo', text: 'Importar el extracto del banco: en Gastos o en Personal, toca 🏦 Importar y elige el Excel (o CSV) que descargas del banco. Ves todos los movimientos y eliges cuáles apuntar como gasto común, cuáles van a Personal y cuáles no. El archivo se lee en tu dispositivo y no se guarda.' },
      { kind: 'mejora', text: 'Al importar, la app sugiere la categoría por el comercio, recuerda dónde apuntaste antes algo con el mismo nombre y avisa de lo que parece ya apuntado para no duplicarlo.' },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-10-13',
    changes: [
      { kind: 'nuevo', text: 'Cierre de mes: al empezar un mes nuevo, la app muestra una vez el resumen del anterior (cuánto gastasteis, comparado con el mes previo, en qué se os fue el presupuesto, quién pagó y el saldo). También se puede ver en Presupuesto → Ver resumen de este mes.' },
      { kind: 'nuevo', text: 'Huchas comunes en Presupuesto: cread objetivos de ahorro (viaje, sofá…) con una meta, y apuntad lo que mete o saca cada uno.' },
      { kind: 'nuevo', text: 'Fijos en Personal: ingresos y gastos que se apuntan solos cada semana, mes o año (nómina, gimnasio, suscripciones). Se pueden pausar, editar o borrar.' },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-10-13',
    changes: [
      { kind: 'nuevo', text: 'Pestaña Personal: apunta tus propios gastos e ingresos. Solo los ves tú y no cuentan en los gastos comunes. Muestra lo que te queda en el mes, también descontando tu parte de lo común.' },
      { kind: 'mejora', text: 'Menos pestañas: Comunes (Gastos y Saldo), Resumen (Presupuesto y Gráficos), Personal y Ajustes.' },
      { kind: 'mejora', text: 'Tocar el saldo en Gastos lleva directamente a Saldo.' },
      { kind: 'mejora', text: 'La exportación incluye también tus movimientos personales.' },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-10-13',
    changes: [
      { kind: 'nuevo', text: 'Escanear ticket: al añadir un gasto, haz una foto al ticket y la app rellena el importe total, la fecha, la tienda y, si la reconoce, la categoría. Revísalo antes de guardar.' },
      { kind: 'nuevo', text: 'El ticket se lee dentro del móvil: la foto no se envía a ningún sitio ni se guarda. La primera vez descarga el lector (unos 6 MB).' },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-10-13',
    changes: [
      { kind: 'nuevo', text: 'Gastos fijos: al añadir un gasto puedes elegir que se repita cada semana, cada mes o cada año, y se apunta solo. Se ven, editan y pausan en Gastos → 🔁 Gastos fijos.' },
      { kind: 'nuevo', text: 'Buscador de gastos por nota, categoría, quién pagó o importe, con filtro por categoría, en el mes o en todo el historial.' },
      { kind: 'nuevo', text: 'Pestaña Gráficos: gasto de los últimos 12 meses (total o por categoría), en qué se va el dinero, quién ha pagado y cuánto es fijo.' },
      { kind: 'nuevo', text: 'Avisos de presupuesto por categoría al 80 %, 90 % o 100 %, o sin aviso. Se eligen en Presupuesto.' },
      { kind: 'nuevo', text: 'Al entrar en la app, una ventana reúne los presupuestos del mes que han llegado a su aviso. También se ven arriba en Gastos.' },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-10-13',
    changes: [
      { kind: 'nuevo', text: 'Registro de gastos compartidos con importe, fecha, categoría, quién pagó y nota.' },
      { kind: 'nuevo', text: 'Saldo entre los dos y reembolsos para dejarlo a cero.' },
      { kind: 'nuevo', text: 'Reparto 50/50 por defecto, o por porcentaje, por importe o solo de una persona en cada gasto.' },
      { kind: 'nuevo', text: 'Presupuesto mensual por categoría comparado con lo gastado.' },
      { kind: 'nuevo', text: 'Espacio privado para dos personas con invitación por email.' },
      { kind: 'nuevo', text: 'Los cambios de tu pareja aparecen al momento, sin recargar.' },
      { kind: 'nuevo', text: 'Se puede instalar en el móvil desde Ajustes.' },
      { kind: 'nuevo', text: 'Exportar los datos (CSV o JSON) y borrar el espacio o la cuenta.' },
      { kind: 'nuevo', text: 'Historial de versiones con sus novedades y correcciones.' },
    ],
  },
];

export const KIND_LABEL: Record<ChangeKind, string> = {
  nuevo: 'Nuevo',
  mejora: 'Mejora',
  correccion: 'Corrección',
};
