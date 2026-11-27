# Componentes por funcionalidad

> **Estado:** solo especificacion. En esta iteracion no hay componentes React ni llamadas a la API implementadas.

Este documento describe la composicion actual del dashboard y los componentes previstos para las funcionalidades analiticas. Los requisitos del PM son la fuente de verdad; las diferencias con la API y su resolucion estan en `dashboard-api-alignment.md`, cuya tabla "Requisito del PM | Estado | Diferencia | Resolucion" es el punto de partida.

## Estado actual

`App` actua como contenedor: solicita `GET /api/metrics`, calcula KPIs y series mensuales en el cliente, y presenta `DashboardHeader`, `KPIRow`, `IncomeOutcomeChart` y `ProfitPercentChart`. Los componentes de grafico usan `Card` y `Skeleton` para los estados de carga y contemplan la ausencia de datos.

La implementacion actual no obtiene facets, no filtra por fechas, no muestra alertas, no tiene paneles de ingresos por segmento ni la pagina comparativa. El periodo del encabezado tambien esta fijado a `2024 - Full Year`; al conectar el filtro debe derivarse del rango seleccionado, no de una constante.

El proyecto no tiene enrutador: `frontend/package.json` no incluye `react-router` ni equivalente. La pagina nueva de la seccion 4 requiere resolver el enrutado (ver "Decision pendiente de enrutado").

## Componentes compartidos

### `DashboardHeader` (existente)

- Muestra el nombre del dashboard y el periodo activo.
- Debe recibir el periodo derivado del rango seleccionado cuando se implemente el filtro.
- No solicita datos ni aplica filtros.

### `DateRangeFilter` (propuesto)

- Presenta controles para fecha inicial y final.
- Obtiene `min_date` y `max_date` desde `GET /api/metrics/facets` para acotar las fechas seleccionables. Facets informa limites y opciones; no aplica el filtro.
- Emite fechas como `YYYY-MM-DD`. Cada fecha es opcional y, cuando se envia, el backend trata ambos extremos como inclusivos.
- El contenedor de la pagina conserva el rango y lo envia como `start_date` y `end_date` a cada consulta compatible.
- Debe impedir o comunicar un rango invalido en el que la fecha inicial sea posterior a la final.
- Decision de producto: el estado inicial tiene ambas fechas omitidas, lo que representa todos los datos disponibles. `min_date` y `max_date` limitan el calendario; no se convierten automaticamente en filtros. El encabezado presenta ese estado como "Todo el periodo disponible".

Props:

```ts
interface DateRangeFilterProps {
	facets: FacetsResponse | null
	value: DateRangeFilter
	onChange: (value: DateRangeFilter) => void
	disabled?: boolean
}
```

Los tipos de rango existentes estan en `param-types.ts`; el contrato de respuestas esta en `api-types.ts`.

## 1. Filtro por rango de fechas

**Composicion:** `DashboardPage` (`App`, existente) coordina el nuevo `DateRangeFilter` con los widgets que dependan del periodo.

**Requisitos del PM (fuente de verdad):**

- Dos inputs de fecha, inicio y fin, en la parte superior del dashboard. Se ubican en una barra de herramientas entre `DashboardHeader` y `KPIRow`.
- Las fechas se envian a la API en formato `YYYY-MM-DD`.
- Ambos inputs son opcionales. Si estan vacios, el dashboard muestra todos los datos disponibles.
- El rango disponible (fecha mas antigua y mas reciente del dataset) se muestra como texto cerca de los inputs, por ejemplo "Datos disponibles: 2025-01-03 a 2026-11-27". Procede de `min_date` y `max_date` de `GET /api/metrics/facets`.
- El filtro afecta a **todos los datos que se muestran actualmente** en la pagina, no solo a algunos widgets.

**Alcance del filtro:** cada cambio de rango vuelve a solicitar `GET /api/metrics` con `start_date` y/o `end_date`. Los KPIs (`KPIRow`), `IncomeOutcomeChart` y `ProfitPercentChart` se calculan a partir de esa respuesta filtrada. La pagina comparativa (seccion 4) y los paneles de la seccion 3 usan el mismo rango, y la tabla de alertas (seccion 2) tambien lo recibe como `start_date` y `end_date`.

**Diferencia con el codigo actual:** `App.tsx` solicita `GET /api/metrics` sin fechas y no consulta facets. Esta funcionalidad requiere cambiar esa carga para pasar el rango. Esta spec no modifica codigo.

**Rango disponible y errores:**

- Mientras se cargan los facets, el texto muestra "Cargando rango disponible...".
- Si `GET /api/metrics/facets` falla, el texto muestra "Rango no disponible" y los inputs siguen activos. La API acepta cualquier fecha valida, por lo que el filtro no se bloquea (supuesto, ver dudas).
- Si la fecha inicial o final queda fuera de `min_date`..`max_date`, el calendario no la permite; si se escribe a mano, se muestra aviso y no se envia la consulta (supuesto).

**Flujo de datos:** consultar facets una vez para obtener los limites disponibles; al cambiar el rango, volver a solicitar los datos del widget correspondiente pasando las fechas por query. Las rutas analiticas disponibles incluyen `/api/metrics`, `/api/metrics/summary`, `/api/metrics/categories/top` y `/api/metrics/alerts`. El endpoint `/api/metrics/facets` no recibe ni aplica el rango.

Los filtros de categoria, tipo de operacion o segmento solo se deben enviar a rutas que los admitan. La API no define un unico objeto de filtro compartido en el servidor; `DateRangeFilter` es una composicion de parametros del cliente.

Al serializar la consulta, omitir las fechas no seleccionadas en vez de enviar `undefined` como texto.

## 2. Tabla de alertas con umbral configurable

### `AlertThresholdInput` (propuesto)

**Ubicacion:** `frontend/src/components/dashboard/alert-threshold-input.tsx`, dentro de la seccion de alertas, encima de `AlertsTable`.

**Responsabilidad:** capturar el umbral, validarlo y notificar solo los valores validos al contenedor. No consulta la API ni formatea la tabla.

**Requisitos del PM:**

- Rango permitido: `0.01` a `1.0`, ambos incluidos.
- Valor por defecto: `0.3`.
- Formato: decimal, igual que `threshold` de la API (`0.3` = 30 %).

**Props:**

| Prop | Tipo | Obligatoria | Por defecto | Descripcion |
| --- | --- | --- | --- | --- |
| `value` | `number` | Si | — | Ultimo valor valido comprometido. El contenedor pasa `0.3` como inicial. |
| `onValidChange` | `(value: number) => void` | Si | — | Callback que se invoca solo con valores validos dentro de `[0.01, 1.0]`. |
| `disabled` | `boolean` | No | `false` | Deshabilita el control (ver estados). |
| `id` | `string` | No | generado | Id del input, usado por la etiqueta y el mensaje de error. |

```ts
interface AlertThresholdInputProps {
	value: number
	onValidChange: (value: number) => void
	disabled?: boolean
	id?: string
}

const ALERT_THRESHOLD_MIN = 0.01
const ALERT_THRESHOLD_MAX = 1.0
const ALERT_THRESHOLD_DEFAULT = 0.3
```

**Validacion:**

| Entrada | Resultado | Mensaje de error |
| --- | --- | --- |
| Vacia o solo espacios | Error. No se llama a `onValidChange`. | "Introduce un umbral entre 0.01 y 1.0." |
| No numerica (por ejemplo `abc`, `0.3x`) | Error. No se llama a `onValidChange`. | "El umbral debe ser un numero, por ejemplo 0.3." |
| Numerica menor que `0.01` (incluido `0` y negativos) | Error. No se llama a `onValidChange`. | "El umbral minimo es 0.01." |
| Numerica mayor que `1.0` | Error. No se llama a `onValidChange`. | "El umbral maximo es 1.0." |
| Dentro de `[0.01, 1.0]` (incluidos ambos extremos) | Valido. Se llama a `onValidChange(numero)`. | Ninguno |

Reglas adicionales:

- Se acepta el punto y la coma como separador decimal; ambos se normalizan a punto antes de convertir (supuesto, ver dudas).
- El texto se recorta de espacios antes de validar. No hay limite de decimales en el rango (supuesto).
- Si la entrada es invalida, **no se lanza la peticion** de alertas y el contenedor **mantiene el ultimo valor valido** (`value`) como umbral de la tabla.
- La validacion se evalua al cambiar el texto. La peticion se dispara solo con un valor valido, con un retraso de 400 ms desde el ultimo cambio.
- Al perder el foco con una entrada invalida, el texto vuelve al ultimo valor valido y el error desaparece. La tecla Escape hace lo mismo.
- Se usa `type="text"` con `inputMode="decimal"` para no depender de la interpretacion del navegador en `type="number"`.

**Estados:**

- **Normal:** muestra `value` con formato decimal; sin mensaje.
- **Error:** borde con el color de error, `aria-invalid="true"`, `aria-describedby` apuntando al mensaje de error visible debajo del campo. La tabla sigue mostrando los resultados del ultimo valor valido, y el encabezado de la tabla indica ese umbral (por ejemplo "Umbral aplicado: 0.3").
- **Deshabilitado:** la prop `disabled` deshabilita el campo de forma nativa (atenuado, sin entrada). **Decision:** no se activa mientras hay una consulta en curso. Un input deshabilitado pierde el foco mientras el usuario escribe, y la consulta se dispara al escribir. Activarla durante la consulta queda pendiente de la duda 4.

**Envio a la API:** parametro `threshold`, valor numerico decimal, por ejemplo `threshold=0.3`. La API acepta cualquier decimal `>= 0` y no tiene maximo; el limite de `1.0` se aplica solo en cliente. No hay diferencia que requiera endpoint alternativo.

**Criterios de aceptacion:**

1. El input aparece en la seccion de alertas y muestra `0.3` al cargar la pagina.
2. Los valores `0.01` y `1` (o `1.0`) se aceptan y disparan la consulta con `threshold=0.01` y `threshold=1`.
3. Los valores `0`, `0.009`, `1.01`, `-0.5`, vacio, `abc` y `0.3x` muestran el mensaje de error correspondiente y no generan ninguna peticion nueva.
4. Con una entrada invalida, la tabla conserva los datos del ultimo valor valido y el encabezado de la tabla indica ese umbral.
5. Al perder el foco o pulsar Escape con una entrada invalida, el texto vuelve al ultimo valor valido.
6. Con `disabled`, el campo no acepta entrada y no lanza peticiones.
7. El campo tiene etiqueta visible, `aria-invalid` y `aria-describedby` correctos en estado de error.

### `AlertsTable` (propuesto)

- Consume `AlertsResponse` y presenta una fila por periodo devuelto por `GET /api/metrics/alerts`.
- Columnas (requisito del PM): periodo (`period`), outcome registrado (`outcome_total`), media movil de los 3 periodos anteriores (`baseline_average`) e incremento porcentual (`increase_ratio`).
- Formatea `increase_ratio` como porcentaje multiplicando el decimal por 100; por ejemplo, `0.3` se muestra como `30 %`.
- No muestra severidad, categoria, causa ni recomendacion: esos campos no existen en la respuesta.
- **Estado vacio (requisito del PM):** si la respuesta es `[]`, la tabla no desaparece. Muestra el mensaje "No se detectan anomalias para el umbral de 30 %." dentro de la tarjeta. No es un error.
- Contempla carga (skeleton) y error ("No se pudieron cargar las alertas..."). En error no muestra filas anteriores. Usa `Card` y `Skeleton` sin anidar una tarjeta dentro de otra.
- **Ubicacion (requisito del PM):** debajo de los graficos existentes, como seccion propia `AlertsSection` (`frontend/src/components/dashboard/alerts-section.tsx`), que contiene el input de umbral y la tabla.
- **Rango de fechas (Funcionalidad 1):** si `start_date` o `end_date` estan activos, se envian a la consulta. Si estan vacios, no se envian. Hasta que la Funcionalidad 1 tenga UI, `App` pasa un rango vacio.
- Decision de producto: consultar por defecto por mes con `threshold=0.3` (30 %) y sin `business_type`, es decir, todos los segmentos agregados. No se muestran selectores de granularidad ni de segmento en esta iteracion. **Cambio respecto a la version anterior:** el umbral si se expone, mediante `AlertThresholdInput`, porque el requisito del PM lo exige.

Props:

```ts
interface AlertsTableProps {
	rows: AlertsResponse
	threshold: number
	loading: boolean
	error: string | null
}
```

**Consulta:** `GET /api/metrics/alerts`. Admite `threshold` (por defecto `0.3`, minimo `0` en la API; el rango de producto es `0.01`-`1.0`), `group_by` (`day`, `week` o `month`; por defecto `month`), fechas opcionales y `business_type` opcional (`B2B` o `B2C`). `period` depende de `group_by`: fecha `YYYY-MM-DD`, semana ISO `YYYY-Www` o mes `YYYY-MM`.

`AlertsParams` describe el query completo, incluyendo `group_by` y `business_type`; el contenedor aplica los defaults de producto anteriores.

## 3. Ingresos por categoria: paneles B2B y B2C

> **Superada:** esta seccion describe el diseno anterior. La especificacion vigente esta en `funcionalidad-3-comparativa.md`.

**Cambio respecto a la version anterior:** la tabla combinada de gastos (`operation_type=outcome`) se sustituye por dos paneles de ingresos (`operation_type=income`), uno por segmento. El requisito del PM indica ingresos, no gastos, y paneles separados.

### `IncomeCategoryPanel` (propuesto)

**Ubicacion:** `frontend/src/components/dashboard/income-category-panel.tsx`. Se renderiza dos veces en el contenedor, con `businessType="B2B"` y `businessType="B2C"`.

**Responsabilidad:** mostrar, para un segmento, cada categoria de ingreso con su total y su porcentaje sobre el total del segmento. Enlaza a la pagina de la seccion 4.

**Props:**

| Prop | Tipo | Obligatoria | Por defecto | Descripcion |
| --- | --- | --- | --- | --- |
| `businessType` | `BusinessType` | Si | — | Segmento del panel (`B2B` o `B2C`). Solo define el titulo y el enlace; no vuelve a consultar la API. |
| `rows` | `TopCategoriesResponse` | Si | — | Filas devueltas por la solicitud de ese segmento. |
| `loading` | `boolean` | No | `false` | Muestra el estado de carga. |
| `error` | `string \| null` | No | `null` | Mensaje de error de la solicitud de ese segmento. |
| `onRetry` | `() => void` | No | — | Reintenta la solicitud del segmento. Si no se pasa, no se muestra el boton. |
| `comparisonHref` | `string` | Si | — | Enlace a la pagina comparativa, con el rango activo en la query string. |

```ts
interface IncomeCategoryPanelProps {
	businessType: BusinessType
	rows: TopCategoriesResponse
	loading?: boolean
	error?: string | null
	onRetry?: () => void
	comparisonHref: string
}
```

**Origen de datos:** el contenedor hace `GET /api/metrics/categories/top?operation_type=income&business_type=<B2B|B2C>&limit=20` y, si hay rango, agrega `start_date` y `end_date`. Las dos solicitudes se lanzan en paralelo y cada una alimenta solo su panel.

**Columnas:** categoria (texto legible: "Sales", "Others"; las claves tecnicas se mantienen en la API), total (`total_amount`, con `formatCurrency`) y porcentaje sobre el total del segmento.

**Calculo del porcentaje:** segun `dashboard-api-alignment.md`, seccion 3:

- `total_grupo` = suma de `total_amount` de todas las filas del panel.
- `porcentaje_fila` = `total_amount / total_grupo * 100`, redondeado a un decimal (mitad hacia arriba), formato `NN.N %`.
- Si `total_grupo` es `0` o `rows` esta vacio, el porcentaje se muestra como `—`.
- Los porcentajes pueden sumar un valor distinto de 100.0 por redondeo; es esperado.

**Orden de filas:** el orden de la API (`total_amount` descendente). Si dos filas tienen el mismo total, se mantiene el orden devuelto por la API.

**Estados:**

- **Carga:** `Skeleton` con la forma de la tabla (cabecera y dos filas). Se usa `Card` como contenedor, sin tarjeta anidada.
- **Vacio:** `rows` es `[]` con HTTP 200. Mensaje "No hay ingresos en el periodo seleccionado para este segmento." No se muestra como error.
- **Error:** mensaje "No se pudieron cargar los ingresos de B2B." (o B2C) con boton "Reintentar" si `onRetry` existe. Se usa `role="alert"` para anunciarlo.
- **Normal:** tabla con las filas, el total del segmento en el pie de la tabla y el enlace a la pagina comparativa.

**Consistencia entre paneles:** si una de las dos solicitudes falla, solo ese panel muestra error; el otro conserva sus datos. Esto difiere de la version anterior, que mostraba error en toda la comparacion (ver dudas). La pagina comparativa de la seccion 4 sí muestra error completo si falla cualquiera de sus dos solicitudes.

**Accesibilidad:** la tabla usa `<caption>` con el nombre del segmento, cabeceras `<th scope="col">` y el porcentaje como texto (no solo como barra visual).

**Criterios de aceptacion:**

1. Hay dos paneles, B2B y B2C, cada uno con su propia solicitud `operation_type=income&business_type=<segmento>`.
2. Ninguna fila muestra gastos (`operation_type=outcome`).
3. Cada fila muestra categoria, total y porcentaje; el porcentaje se calcula sobre la suma del segmento y no sobre el total global.
4. Un segmento sin filas muestra el estado vacio, no cero ni error.
5. Si falla una solicitud, solo su panel muestra error y ofrece reintento.
6. Las filas aparecen en orden de `total_amount` descendente.
7. El enlace de cada panel abre la pagina comparativa conservando el rango activo.

### Navegacion desde los paneles

- Cada panel incluye un enlace "Ver comparativa de ingresos B2B vs B2C" que lleva a la pagina de la seccion 4.
- El enlace se construye con el rango activo (`start_date` y `end_date`, si estan definidos) para que la pagina muestre el mismo periodo.

### Decision pendiente de enrutado

El proyecto no tiene enrutador. Opciones:

- **A (recomendada):** añadir `react-router` y definir la ruta `/ingresos/comparativa-b2b-b2c`. Es una dependencia nueva y debe aprobarse.
- **B:** sin dependencia, mostrar la pagina cuando la URL coincide con `window.location.pathname`, gestionado con el estado de `App`. Requiere mas codigo propio y no permite navegacion atras de forma natural.

Hasta que se decida, la ruta es provisional y el enlace de los paneles no esta implementado.

## 4. Pagina comparativa de ingresos B2B vs B2C (nueva)

> **Superada:** esta seccion describe el diseno anterior (grafico mensual). La especificacion vigente esta en `funcionalidad-3-comparativa.md`.

**Ruta:** `/ingresos/comparativa-b2b-b2c` (provisional, ver decision de enrutado).

**Objetivo:** comparar, mes a mes, los ingresos del segmento B2B frente al segmento B2C, para ver que segmento aporta mas y como evoluciona cada uno.

**Componente de pagina:** `IncomeSegmentComparisonPage` (`frontend/src/pages/income-segment-comparison-page.tsx`, propuesto). Es el contenedor: lee el rango de la query string, lanza las dos solicitudes y pasa los datos unidos a `B2BvsB2CIncomeChart`.

**Componente de grafico:** `B2BvsB2CIncomeChart` (`frontend/src/components/dashboard/b2b-vs-b2c-income-chart.tsx`, propuesto).

**Tipo de grafico:** barras agrupadas (`BarChart` de Recharts), una agrupacion por mes y dos barras por agrupacion (B2B y B2C).

**Justificacion:** el requisito es comparar dos grupos en magnitud absoluta de ingresos. Con pocos periodos (un maximo de doce meses con el rango por defecto), las barras agrupadas permiten comparar cada mes lado a lado y leer los valores. Una linea seria util para la tendencia, pero hace menos evidente la diferencia en un mismo mes; queda como alternativa si el PM la prefiere.

**Ejes y leyenda:**

- Eje X: periodo mensual, etiquetado con el mismo formato que el resto del dashboard (`formatMonthYearLabel`, por ejemplo "Jan 2026"). Si hay muchos meses en pantalla pequeña, se muestran etiquetas alternas en lugar de rotarlas.
- Eje Y: ingresos en moneda con `formatCurrency` (USD, sin decimales, como en el resto del dashboard), comenzando en `0`.
- Leyenda: "B2B" y "B2C", visibles debajo del grafico. Los colores se distinguen tambien por la leyenda textual, no solo por color.
- Tooltip: periodo, y para cada segmento su ingreso (`formatCurrency`). Si un segmento no tiene movimientos en ese periodo, indica "sin movimientos".

**Origen de datos:** dos solicitudes a `GET /api/metrics/summary?group_by=month&operation_type=income&business_type=B2B` y la misma con `business_type=B2C`, con `start_date` y `end_date` si hay rango. Se lee el campo `income` de cada fila; `outcome` y `net` no se usan en esta pagina.

**Union de datos en cliente:** las dos respuestas se unen por `period`. Un periodo presente solo en un segmento toma `0` para el otro (supuesto, ver dudas). Las filas quedan ordenadas por `period` ascendente, que es el orden que devuelve la API.

**Filtros y periodo:** la pagina usa el mismo `DateRangeFilter` de la seccion 1. El rango se toma de la query string (`start_date`, `end_date`) y, al cambiarlo, se actualiza la URL. El encabezado muestra el periodo derivado del rango ("Todo el periodo disponible" si no hay fechas), no una constante.

**Estados:**

- **Carga:** `Skeleton` con la forma del grafico (titulo, area de barras y leyenda). No se muestra un grafico vacio mientras carga.
- **Vacio:** ambas respuestas son `[]` o todos los valores de `income` son `0`. Mensaje "No hay ingresos en el periodo seleccionado." y el `DateRangeFilter` sigue disponible para cambiar el rango.
- **Error:** si falla cualquiera de las dos solicitudes, se muestra error para toda la comparacion con boton "Reintentar". No se muestra un grafico con un solo segmento, porque seria una comparacion parcial.

**Responsive:**

- Contenedor a ancho completo (`ResponsiveContainer width="100%"`).
- Altura de 280 px en movil y 400 px desde `sm` en adelante.
- En movil, la leyenda queda debajo del grafico y las etiquetas del eje X se reducen o se alternan.
- Sin desplazamiento horizontal de la pagina en ningun ancho.

**Accesibilidad:**

- El grafico tiene `role="img"` y un `aria-label` con el resumen: segmentos comparados, rango y el mes con mayor ingreso de cada uno.
- Tabla de datos equivalente, visible debajo del grafico o desplegable con un boton, con columnas periodo, B2B y B2C. Permite leer las cifras sin usar el raton y sustituye al tooltip para usuarios de teclado.
- Los colores de las barras cumplen un contraste minimo de 3:1 frente al fondo de la tarjeta (criterio para elementos graficos).
- Las barras no dependen solo del color: la leyenda es textual y la tabla de datos repite los valores.
- Los controles del `DateRangeFilter` y el boton de reintento son accesibles por teclado con foco visible.

**Criterios de aceptacion:**

1. La pagina tiene una ruta propia y no esta dentro de los paneles de la seccion 3.
2. El grafico compara ingresos (`income`) de B2B y B2C por mes, y ninguna serie usa gastos.
3. Cada barra del grafico coincide con el campo `income` de la respuesta de `summary` del segmento y periodo correspondiente.
4. Un periodo presente solo en un segmento muestra `0` para el otro y el tooltip indica "sin movimientos".
5. Con el rango definido en la query string, ambas solicitudes usan `start_date` y `end_date`, y la pagina muestra ese periodo en el encabezado.
6. Si falta un segmento por error, la pagina muestra error completo y no un grafico parcial.
7. Hay skeleton durante la carga, mensaje de vacio sin error cuando no hay ingresos, y tabla de datos equivalente accesible por teclado.
8. Los paneles de la seccion 3 enlazan a esta pagina conservando el rango activo.

## Convenciones de implementacion

Fuentes revisadas antes de esta spec: `README.md`, `memory-bank/`, `verification.md`, `.agents/rules/financial-dashboard.md`, `.agents/skills/accessibility/SKILL.md`, `frontend/src/App.tsx`, `frontend/src/components/dashboard/income-outcome-chart.tsx`, `frontend/src/index.css` y `frontend/vite.config.ts`. **No existe carpeta `/docs`.**

- Las llamadas a la API usan `const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ""` y `${API_BASE_URL}/api/...`, como `App.tsx`.
- Carga con `Card` + `Skeleton` y `role="status"`; error con `role="alert"` y boton "Reintentar", como el banner de `App.tsx`.
- Graficos: contenedor visual con `aria-hidden="true"` y tabla `sr-only` con `<caption>` que repite los valores, como `IncomeOutcomeChart`.
- Colores: los tokens `--chart-income` y `--chart-outcome` estan reservados a ingreso y gasto. Usar otros tokens para series de segmentos.
- Pruebas: la cobertura actual solo cubre utilidades (`financial-utils.ts`). Los cambios de fetch, estados o interaccion requieren pruebas de componente con `fetch` mockeado, segun `memory-bank/estado-actual.md`.

- Los nuevos componentes visuales deben seguir el patron de archivos kebab-case usado en `src/components/dashboard/`.
- El contenedor coordina consultas y filtros; los componentes reciben datos tipados y estados de presentacion, sin duplicar agregaciones que ya realiza la API. Las unicas agregaciones en cliente son el porcentaje de la seccion 3 y la union por `period` de la seccion 4, que la API no ofrece.
- Reutilizar `Card` y `Skeleton` para mantener la presentacion coherente y cubrir los estados de carga y vacio.
- Mantener alineados los tipos TypeScript con los modelos y parametros de FastAPI. La referencia funcional del contrato esta en `dashboard-api-alignment.md`.

## Supuestos y dudas abiertas para el PM

**Supuestos hechos en esta spec:**

1. El umbral se expresa como decimal (`0.3` = 30 %), igual que la API, y no como porcentaje.
2. Se aceptan coma y punto como separador decimal.
3. No se limita el numero de decimales del umbral dentro del rango.
4. El input de umbral se deshabilita mientras hay una peticion de alertas en curso.
5. Los porcentajes de la seccion 3 usan un decimal y redondeo mitad hacia arriba; la suma puede no ser exactamente 100.0.
6. En la pagina comparativa, un mes sin movimientos para un segmento se representa como `0`.
7. El grafico es de barras agrupadas; la linea queda como alternativa.
8. Los dos paneles de la seccion 3 son independientes: si falla uno, el otro se muestra. La pagina comparativa, en cambio, muestra error completo.
9. La moneda es USD sin decimales, igual que el resto del dashboard.
10. Si los facets fallan, los inputs de fecha siguen activos y el filtro no se bloquea.
11. Una fecha escrita a mano fuera de `min_date`..`max_date` muestra aviso y no lanza la consulta.
12. La media movil usa los 3 periodos inmediatamente anteriores. Los primeros 3 periodos no tienen baseline y no generan alerta.
13. Si la media movil es `0`, no se genera alerta para ese periodo (la API ya lo hace asi).
14. El umbral se aplica con el debounce de 400 ms; la tabla muestra el umbral con el que se consulto.

**Dudas abiertas:**

1. **Enrutado:** ¿se aprueba añadir `react-router` (opcion A) o se prefiere una solucion sin dependencia (opcion B)?
2. **Formato del umbral:** ¿el PM espera ver el umbral como decimal (`0.3`) o como porcentaje (`30 %`)? La spec asume decimal.
3. **Separador decimal:** ¿se acepta coma (`0,3`) o solo punto?
4. **Estado deshabilitado del umbral:** ¿es correcto deshabilitarlo mientras se carga la tabla de alertas?
5. **Informacion de la API en produccion:** en los datos generados, los ingresos solo tienen categorias `sales` y `others`, por lo que el panel B2B o B2C tendra como mucho dos filas. ¿Los datos reales pueden tener mas categorias de ingreso?
6. **Meses sin movimientos:** ¿se muestra `0` o un hueco en el grafico cuando un segmento no tiene movimientos en un mes?
7. **Tipo de grafico:** ¿barras agrupadas (propuesta) o lineas?
8. **Error en paneles de la seccion 3:** ¿mostrar error por panel (propuesta) o error completo como en la version anterior?
