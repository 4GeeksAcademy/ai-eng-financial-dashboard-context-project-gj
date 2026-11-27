# Contrato API del dashboard

Esta guia relaciona las tres funcionalidades con los endpoints que consumen, sus tipos TypeScript, los valores validos de cada parametro, casos limite y lo que debe mostrar la UI. Los requisitos del PM son la fuente de verdad. Las diferencias con la API estan en `dashboard-api-alignment.md` (desajustes D1 a D14) y la especificacion detallada de F3 esta en `funcionalidad-3-comparativa.md`.

> **Estado:** solo especificacion. En esta iteracion no hay componentes React ni llamadas a la API implementadas.

## Verificacion de rutas

Rutas, parametros, enums, defaults y limites se verificaron contra `/openapi.json`, el esquema que sirve `/docs` en el backend local (`http://localhost:8000/docs`). Esta verificacion confirma el backend de este workspace, con datos generados; no implica que una instancia desplegada tenga la misma version.

Endpoints del esquema usados por estas funcionalidades:

| Metodo y ruta | Parametros de query | Respuesta 200 |
| --- | --- | --- |
| `GET /api/metrics` | `start_date`, `end_date`, `category`, `operation_type` | `FinancialMovement[]` |
| `GET /api/metrics/facets` | ninguno | `MetricsFacets` |
| `GET /api/metrics/alerts` | `threshold`, `group_by`, `start_date`, `end_date`, `business_type` | `MetricsAlert[]` |
| `GET /api/metrics/categories/top` | `operation_type`, `limit`, `start_date`, `end_date`, `business_type` | `TopCategoryItem[]` |

Otros endpoints del esquema (`/api/metrics/summary`, `/comparison`, `/b2b`, `/b2c`, `/health`) no son necesarios para estas tres funcionalidades.

## Tipos TypeScript

| Tipo | Archivo | Uso |
| --- | --- | --- |
| `DateRangeFilter` | `param-types.ts` | Query de rango de fechas |
| `AlertsParams` | `param-types.ts` | Query de `GET /api/metrics/alerts` |
| `TopCategoriesParams` | `param-types.ts` | Query de `GET /api/metrics/categories/top` |
| `FacetsResponse` | `api-types.ts` | Respuesta de `GET /api/metrics/facets` |
| `AlertEntry`, `AlertsResponse` | `api-types.ts` | Filas y lista de `GET /api/metrics/alerts` |
| `CategoryEntry`, `TopCategoriesResponse` | `api-types.ts` | Filas y lista de `GET /api/metrics/categories/top` |
| `FinancialMovement` | `../src/lib/financial-types.ts` | Fila de `GET /api/metrics` |
| `OperationType`, `Category`, `BusinessType`, `GroupBy` | `../src/lib/financial-types.ts` | Enums de los parametros |

`FinancialMovement` no esta en `api-types.ts`; vive en `src/lib/financial-types.ts`. Los tipos de respuesta de `api-types.ts` no incluyen `null` como valor de campo.

## 1. Filtro por rango de fechas

### Endpoints y tipos

| Peticion | Query TypeScript | Respuesta TypeScript | Uso |
| --- | --- | --- | --- |
| `GET /api/metrics/facets` | ninguna | `FacetsResponse` | Limites `min_date` y `max_date` del rango disponible. |
| `GET /api/metrics` | `DateRangeFilter` | `FinancialMovement[]` | Movimientos filtrados que alimentan KPIs y graficos. |

```ts
// Peticion: query opcional
const params: DateRangeFilter = { start_date: "2026-01-01", end_date: "2026-03-31" }

// Respuesta de GET /api/metrics/facets
const facets: FacetsResponse = {
  operation_types: ["income", "outcome"],
  business_types: ["B2B", "B2C"],
  categories: ["suppliers", "sales", "operational", "administrative", "others"],
  min_date: "2025-11-01",
  max_date: "2026-10-28",
}
```

### Parametros y restricciones

| Parametro | Tipo | Requerido | Valores validos |
| --- | --- | --- | --- |
| `start_date` | `string` | No | Fecha `YYYY-MM-DD`, inclusiva. La API acepta cualquier fecha valida; la UI limita el calendario a `min_date`..`max_date`. |
| `end_date` | `string` | No | Fecha `YYYY-MM-DD`, inclusiva. Mismas reglas que `start_date`. |
| `category` | `Category` | No | Solo en `GET /api/metrics`. No forma parte de este filtro. |
| `operation_type` | `OperationType` | No | Solo en `GET /api/metrics`. No forma parte de este filtro. |

Ambas fechas vacias significan todos los datos disponibles. Si una fecha esta vacia, no se envia en la query: no se envian `undefined` ni `null`. `/api/metrics/facets` no recibe ni aplica el rango.

### Casos limite

| Caso | Comportamiento esperado |
| --- | --- |
| Ambas fechas vacias | Consultar sin `start_date` ni `end_date`. Mostrar "Todo el periodo disponible". No sustituir por `min_date` ni `max_date`. |
| Fecha inicial posterior a la final | No enviar la peticion. Mostrar el error junto a los inputs ("La fecha inicial no puede ser posterior a la fecha final."). |
| Fecha escrita a mano fuera de `min_date`..`max_date` | Mostrar aviso y no enviar la consulta (supuesto de la spec). |
| `GET /api/metrics/facets` falla | Mostrar "Rango no disponible" y mantener los inputs activos; el filtro no se bloquea. |
| Rango valido sin movimientos | Mostrar estado vacio de datos, no un error de red. Mantener los controles. |

### Lo que debe mostrar la UI

- Dos inputs de fecha (inicio y fin) en la parte superior del dashboard, entre el encabezado y los KPIs.
- Texto cerca de los inputs con el rango disponible: "Datos disponibles: `min_date` a `max_date`".
- El rango filtra todos los datos que se muestran: KPIs, graficos mensuales y los datos de F2 y F3.
- El encabezado muestra el periodo derivado del rango, no la constante `2024 - Full Year`.

## 2. Tabla de alertas de anomalias

### Endpoint y tipos

| Peticion | Query TypeScript | Respuesta TypeScript |
| --- | --- | --- |
| `GET /api/metrics/alerts` | `AlertsParams` (incluye `DateRangeFilter`) | `AlertsResponse` (`AlertEntry[]`) |

```ts
// Peticion con los valores por defecto de producto
const params: AlertsParams = { threshold: 0.3, group_by: "month" }

// Respuesta: una fila por periodo con alerta
const rows: AlertsResponse = [
  { period: "2026-03", outcome_total: 88076.9, baseline_average: 59977.58, increase_ratio: 0.4685 },
]
```

### Parametros y restricciones

| Parametro | Tipo | Requerido | Valores validos |
| --- | --- | --- | --- |
| `threshold` | `number` | No | API: numero `>= 0`, sin maximo, por defecto `0.3`. Producto (PM): `0.01` a `1.0` inclusive, por defecto `0.3`. El rango de producto se valida en cliente. |
| `group_by` | `GroupBy` | No | `day`, `week` o `month`; por defecto `month`. Determina el formato de `period`. |
| `start_date` | `string` | No | `YYYY-MM-DD`, inclusiva. |
| `end_date` | `string` | No | `YYYY-MM-DD`, inclusiva. |
| `business_type` | `BusinessType` | No | `B2B` o `B2C`; omitido = todos los segmentos. |

`period` tiene formato `YYYY-MM-DD` para `day`, `YYYY-Www` (semana ISO) para `week` y `YYYY-MM` para `month`. `increase_ratio` es decimal: `0.3` equivale a 30 %.

### Casos limite

| Caso | Comportamiento esperado |
| --- | --- |
| `[]` con HTTP 200 | Mostrar el mensaje de estado vacio. No es un error ni la tabla desaparece. |
| `increase_ratio` igual a `threshold` | No es alerta: la comparacion es estricta (`>`). |
| Valor de umbral no numerico, vacio, `0`, menor que `0.01` o mayor que `1.0` | No enviar la peticion. Mostrar el error del campo y mantener el ultimo umbral valido. |
| HTTP 422 (por ejemplo, `group_by` no admitido o fecha mal formada) | Mostrar error de consulta. No presentar resultados anteriores como si correspondieran a la nueva consulta. |
| Los 3 primeros periodos de la serie | No generan alerta: no tienen media previa completa (decision de la spec, ver D4). |

**Pendiente (D4):** el PM pide la media movil de los 3 periodos anteriores. El backend promedia todos los anteriores. Es un bloqueo de decision del PM: ajustar el backend o calcular en cliente.

### Lo que debe mostrar la UI

- Seccion propia debajo de los graficos existentes.
- Input de umbral: etiqueta visible, valor inicial `0.3`, texto de ayuda con el rango `0.01` a `1.0`, error por campo cuando el valor es invalido.
- Tabla con cuatro columnas: periodo, "Outcome del periodo" (`outcome_total`), "Media movil (3 anteriores)" (`baseline_average`) e "Incremento" (`increase_ratio` multiplicado por 100 y mostrado como porcentaje).
- Estado de carga con esqueleto, estado vacio con mensaje explicito y error con `role="alert"`.
- Encabezado de la tabla con el umbral aplicado, no el escrito.

## 3. Comparacion de ingresos B2B vs B2C

### Endpoints y tipos

| Peticion | Query TypeScript | Respuesta TypeScript | Uso |
| --- | --- | --- | --- |
| `GET /api/metrics/facets` | ninguna | `FacetsResponse` | Catalogo de categorias y limites de fecha. |
| `GET /api/metrics/categories/top?operation_type=income&limit=5&business_type=B2B` | `TopCategoriesParams` | `TopCategoriesResponse` | Seccion B2B. |
| `GET /api/metrics/categories/top?operation_type=income&limit=5&business_type=B2C` | `TopCategoriesParams` | `TopCategoriesResponse` | Seccion B2C. |

```ts
// Peticion de la seccion B2B (la seccion B2C cambia business_type)
const b2b: TopCategoriesParams = {
  operation_type: "income",
  limit: 5,
  business_type: "B2B",
  start_date: "2026-01-01",
  end_date: "2026-03-31",
}

// Respuesta: CategoryEntry por categoria, ordenada por total_amount descendente
const rows: TopCategoriesResponse = [
  { category: "sales", operation_type: "income", total_amount: 557903.97 },
  { category: "others", operation_type: "income", total_amount: 57636.75 },
]
```

El segmento lo define la peticion, no la fila: `CategoryEntry` no incluye `business_type`.

### Parametros y restricciones

| Parametro | Tipo | Requerido | Valores validos |
| --- | --- | --- | --- |
| `operation_type` | `OperationType` | No en la API | `income` (la comparativa lo envia siempre); la API tiene por defecto `outcome`. |
| `limit` | `number` (entero) | No en la API | Entero de `1` a `20`; por defecto `5`. La comparativa envia `5`. TypeScript no expresa entero ni rango; la validacion se hace en el cliente. |
| `business_type` | `BusinessType` | No en la API | `B2B` o `B2C`. La comparativa envia uno por peticion. |
| `start_date` | `string` | No | `YYYY-MM-DD`, inclusiva. Mismo filtro de la funcionalidad 1. |
| `end_date` | `string` | No | `YYYY-MM-DD`, inclusiva. Mismo filtro de la funcionalidad 1. |

Categorias validas: `suppliers`, `sales`, `operational`, `administrative`, `others`. Con `limit=5` la lista cubre todas las categorias del segmento, porque solo existen cinco.

Decision de categorias (D12): `GET /api/metrics/facets` devuelve categorias globales, sin separar por segmento ni por operacion. Por eso facetas sirve como catalogo y las filas de cada segmento salen de `categories/top`. Pendiente de aprobacion del PM.

### Calculo

- `total_grupo` = suma de `total_amount` de las filas de un segmento.
- `porcentaje_fila` = `total_amount / total_grupo * 100`, con un decimal (formato `NN.N %`).
- Si `total_grupo` es `0` o la lista esta vacia, el porcentaje se muestra como `—`.
- Los porcentajes pueden no sumar exactamente 100.0 por redondeo.

### Casos limite

| Caso | Comportamiento esperado |
| --- | --- |
| Un segmento devuelve `[]` con HTTP 200 | Mostrar "No hay ingresos B2B (o B2C) en el periodo seleccionado." en su panel. No es un error. |
| Una peticion falla y la otra responde | Error completo de la comparativa con "Reintentar". El grafico no se muestra con un solo segmento. |
| Rango de fechas invalido (inicio posterior al fin) | No enviar peticiones. Mostrar el error del filtro y "Corrige el rango de fechas para ver los ingresos." en las secciones. |
| Categoria de `categories/top` que no esta en el catalogo de facetas | No mostrarla (las filas se filtran al catalogo). |
| Total del segmento igual a `0` | Porcentajes en `—`; la fila total muestra `0`. |

### Lo que debe mostrar la UI

- Pagina propia, abierta desde un boton "Comparativa de ingresos B2B vs B2C" en el dashboard, con boton "Volver al dashboard". No hay enrutador; la navegacion es un cambio de vista dentro de `App` (pendiente de decision si se quiere URL propia).
- Filtro de fechas (mismo `DateRangeFilter`) con el rango disponible de facets.
- Dos secciones en paralelo, B2B y B2C. Cada una: tabla con categoria (etiqueta en español: Ventas, Otros, Proveedores, Operativo, Administrativo), total de ingresos y porcentaje sobre el total del segmento, y una fila de total.
- Un unico grafico debajo de las dos secciones que compara el total de ingresos de B2B frente a B2C. Los datos del grafico son los mismos totales de las tablas. Contenedor visual con `aria-hidden` y tabla `sr-only` equivalente.
- Estados de carga, vacio y error por seccion, con reintento solo en la seccion afectada; el grafico muestra error completo si falla una peticion.
