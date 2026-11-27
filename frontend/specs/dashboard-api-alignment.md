# Alineacion de funcionalidades del dashboard con la API

> **Estado:** solo especificacion. En esta iteracion no hay componentes React ni llamadas a la API implementadas.

Esta especificacion traduce los requisitos del PM a los parametros y campos que publica la API. **Los requisitos del PM son la fuente de verdad y no se cambian.** Cuando algo no encaja con la API, la diferencia se documenta aqui junto con una resolucion (adaptador, transformacion en cliente, parametro o endpoint alternativo). Si no tiene resolucion, se marca como "Bloqueo / decision pendiente del PM" y no se elimina.

Verificacion de referencia: `backend/app/routes.py` (rutas, parametros, enums y defaults) y `frontend/package.json` (dependencias).

## Tabla de requisitos

| Requisito del PM | Estado en la spec | Diferencia con la API | Resolucion |
| --- | --- | --- | --- |
| **F2.** Input de umbral, rango 0.01 a 1.0 (ambos incluidos), por defecto 0.3 | Especificado en `components.md` (`AlertThresholdInput`) con validacion, estados y criterios de aceptacion | `threshold` acepta cualquier decimal `>= 0` y no tiene maximo. El rango 0.01-1.0 no existe en el backend | Validacion en cliente: solo se envian valores dentro del rango. El backend no se modifica |
| **F2.** Tabla de alertas de anomalias: cuatro columnas (periodo, outcome registrado, media movil de 3 periodos anteriores, incremento %), bajo los graficos, estado vacio explicito y respeto del rango de fechas | Especificada en `components.md` (`AlertsSection` / `AlertsTable`) | El backend calculaba la media de **todos** los periodos anteriores, no la media movil de 3 | Pendiente: ajustar el backend a la media movil de 3 periodos (`BASELINE_WINDOW = 3`). Los campos de respuesta no cambian |
| **F2.** Input de umbral: numerico, 0.01 a 1.0, por defecto 0.3 | Especificado en `components.md` (`AlertThresholdInput`) | `threshold` de la API acepta cualquier decimal `>= 0` | Validacion en cliente. Umbral decimal (`0.3` = 30 %) enviado como `threshold=<decimal>` |
| **F3.** Ingresos, no gastos | Corregido a `operation_type=income` (antes `outcome`) | Ninguna. `operation_type` admite `income` | Consulta con `operation_type=income` |
| **F3.** Dos paneles, B2B y B2C | Rediseñado como dos paneles (antes, una tabla combinada) | La API acepta un solo `business_type` por solicitud; no devuelve B2B y B2C juntos | Dos solicitudes en paralelo a `/api/metrics/categories/top`, una por segmento |
| **F3.** Por panel: categoria, total y porcentaje sobre el total de su grupo | Especificado: el porcentaje se calcula en cliente como `total_amount / suma del grupo` | La API no calcula porcentajes ni totales de grupo | Calculo en cliente. Denominador = suma de todas las categorias del segmento, con `limit=20` para que ninguna quede fuera (ver supuestos) |
| **F3.** Orden de filas y estados (carga, vacio, error) | Especificado por panel | La API ordena por `total_amount` descendente | Se conserva el orden de la API |
| **F3.** Navegacion hacia la pagina comparativa | Especificada en `components.md` | El backend no define rutas de pagina | Ruta cliente y decision de enrutado pendiente (ver dudas) |
| **Pagina nueva.** Grafico comparativo de ingresos B2B vs B2C | Especificada como pagina propia en `components.md` | `/api/metrics/summary` devuelve un solo segmento por solicitud y no hay serie conjunta. `/api/metrics/comparison` **no** sirve: compara un segmento con su periodo anterior, no B2B contra B2C | Dos solicitudes a `/api/metrics/summary?group_by=month&operation_type=income&business_type=B2B|B2C`, leyendo `income`, unidas por `period` en cliente |
| **Pagina nueva.** Filtro de periodo | Usa el mismo `DateRangeFilter` que la funcionalidad 1 | Ninguna | Rango pasado por query string (`start_date`, `end_date`) |

## Desajustes entre el wording del PM y los campos reales de la API

Cada desajuste se resuelve en esta spec. No se cambia la implementacion ni el requisito del PM. Si una resolucion exige cambiar la API, figura como "Bloqueo / decision pendiente del PM".

| ID | Wording del PM | Campo o comportamiento real de la API | Desajuste | Resolucion en la spec |
| --- | --- | --- | --- | --- |
| D1 | "Fecha mas antigua y mas reciente del dataset" | `facets.min_date` y `facets.max_date`, calculados sobre los movimientos generados | Ninguno de nombre. Los limites son los de los movimientos, no de un dataset separado | Se muestran como "Datos disponibles" (F1) |
| D2 | "Filtrar todos los datos que se muestran" | Solo `/api/metrics`, `/summary`, `/categories/top`, `/alerts` y `/comparison` aceptan fechas. `/facets` no filtra. `/comparison` exige `start_date` y `end_date` | No todas las fuentes de la pantalla aceptan rango | El rango se pasa a cada consulta de la pantalla. `/comparison` no se usa en las funcionalidades y no hay conflicto |
| D3 | "Outcome registrado" | `outcome_total`: suma del periodo, no un registro individual | "Registrado" sugiere un movimiento | Columna "Outcome del periodo" (F2). El valor es la suma del periodo |
| D4 | "Media movil de los 3 periodos anteriores" | `baseline_average` del backend es el promedio de **todos** los periodos anteriores. Los 3 primeros periodos no tienen baseline en la especificacion del PM | Desajuste de calculo entre PM y API | **Bloqueo / decision pendiente del PM.** Opcion A (recomendada): ajustar el backend a la media movil de 3 (`BASELINE_WINDOW = 3`), sin cambiar campos. Opcion B: calcular la media en cliente desde `/summary` y perder el filtro por umbral del endpoint, lo que contradice el endpoint que pide el PM. Mientras tanto, F2 no se considera cumplida |
| D5 | "Incremento porcentual" | `increase_ratio` es decimal (`0.3` = 30 %) | Unidades distintas | La UI multiplica por 100 y muestra "30 %" (F2). No se cambia la API |
| D6 | "Umbral numerico entre 0.01 y 1.0, por defecto 0.3" | `threshold` acepta cualquier numero `>= 0`, sin maximo | El rango de producto no existe en la API | Validacion en cliente con `[0.01, 1.0]`. La API no se modifica |
| D7 | "Periodos" (sin granularidad) | `group_by` admite `day`, `week` y `month`; por defecto `month` | El PM no fija granularidad | La spec fija `group_by=month`, el default de la API. Pregunta abierta al PM |
| D8 | "Mensaje explicito de estado vacio" | La API devuelve `[]` con HTTP 200 | El vacio no es un error | Estado vacio con mensaje y sin error (F2) |
| D9 | "Cinco categorias de ingreso principales" | `categories/top` con `limit=5` y `operation_type=income` | Ninguno. `limit` admite 1 a 20 | Se usa `limit=5` |
| D10 | "Nombre de categoria" | `category` es la clave tecnica (`sales`, `others`, `suppliers`, `operational`, `administrative`) | Clave tecnica frente a nombre legible | Etiquetas en la UI: Ventas, Otros, Proveedores, Operativo, Administrativo. La API no cambia |
| D11 | "Porcentaje sobre el total del grupo" | `categories/top` no devuelve porcentajes ni totales de grupo | Campo inexistente | Se calcula en cliente: `total_amount / suma del grupo`. Con `limit=5` la suma cubre todas las categorias |
| D12 | "Categorias disponibles para cada grupo desde facetas" | `facets.categories` es una lista global, sin separar por `business_type` ni por `operation_type` | Facetas no puede dar las categorias de ingreso por grupo | Facetas es el catalogo general. Las filas por grupo salen de `categories/top`. **Pendiente de aprobacion del PM** |
| D13 | "Un unico grafico que compara el total de ingresos de B2B frente a B2C" | No existe un total por grupo en un solo campo | Campo inexistente | El total de cada grupo es la suma de `total_amount` de `categories/top`, mismos datos que la tabla |
| D14 | "Vista comparativa en el dashboard principal" (version anterior) y "nueva pagina" (version actual) | No aplica a la API | Ambiguedad del PM entre dos textos | Se sigue la version mas reciente: pagina nueva. Pregunta abierta al PM |

## 1. Filtro por rango de fechas

**Wording del PM:** "Filtro de rango de fechas".

**Wording alineado:** filtrar movimientos y agregados por `start_date` y `end_date` en formato `YYYY-MM-DD`. Cuando se proporcionen, ambos extremos del rango son inclusivos.

**Contrato disponible:**

- `GET /api/metrics`: `start_date` y `end_date` opcionales. Responde un array de movimientos con `create_date`, `amount`, `operation_type`, `category` y `business_type`.
- `GET /api/metrics/summary`: rango opcional; agrega a `period`, `income`, `outcome` y `net`.
- `GET /api/metrics/categories/top`: rango opcional; devuelve `category`, `operation_type` y `total_amount`.
- `GET /api/metrics/alerts`: rango opcional; limita los periodos usados para producir alertas.
- `GET /api/metrics/comparison`: `start_date` y `end_date` obligatorios; compara el neto del rango con el rango anterior de la misma duracion.

El contrato no define un objeto de rango ni un envoltorio comun: cada endpoint recibe los parametros por query y devuelve su propio formato. `GET /api/metrics/facets` puede aportar `min_date` y `max_date` para acotar controles, pero no aplica el filtro.

## 2. Tabla de alertas de anomalias

**Wording del PM:** "Tabla de alertas de anomalias en el dashboard principal".

**Wording alineado:** tabla de periodos cuyo gasto (`outcome`) supera la media movil del gasto de los 3 periodos anteriores en mas de un umbral configurable. La comparacion es estricta (`>`). No describirla como un detector de categorias, causas o severidades: esos datos no forman parte de la respuesta.

**Endpoint:** `GET /api/metrics/alerts`.

**Query:** `threshold` (por defecto `0.3`, minimo `0` en la API; el rango de producto es 0.01-1.0, validado en cliente), `group_by` (`day`, `week` o `month`; por defecto `month`), `start_date`, `end_date` y `business_type` (`B2B` o `B2C`), estos tres ultimos opcionales.

**Respuesta:** array de filas con:

- `period`: periodo de la alerta.
- `outcome_total`: gasto agregado del periodo.
- `baseline_average`: media movil del gasto de los 3 periodos anteriores. Los 3 primeros periodos de la serie no tienen baseline y no generan alerta.
- `increase_ratio`: aumento relativo como proporcion decimal; `0.3` equivale a 30%. Para mostrar porcentaje, la interfaz debe multiplicar este valor por 100.

La API puede devolver un array vacio. No entrega `severity`, `category`, texto explicativo ni recomendacion.

**Umbral (requisito F2):** input con rango 0.01 a 1.0 inclusive y valor por defecto 0.3, en formato decimal. Se envia como `threshold=<numero>` (por ejemplo `threshold=0.3`). La API no impone maximo; el limite superior lo aplica el cliente. Detalle de validacion y estados en `components.md`.

## 3. Ingresos por categoria: paneles B2B y B2C (F3)

**Wording del PM:** "Ingresos, no gastos. Dos paneles: B2B y B2C. Cada uno muestra categoria, total y porcentaje sobre el total de su grupo."

**Endpoint:** `GET /api/metrics/categories/top`, una solicitud por panel.

**Solicitud por panel:**

- `operation_type=income` (requisito: ingresos, no gastos).
- `business_type=B2B` o `business_type=B2C` (una por panel).
- `limit=20` (maximo permitido por la API; ver calculo de porcentaje).
- `start_date` y `end_date` opcionales, tomados del `DateRangeFilter` de la funcionalidad 1.

**Respuesta:** `CategoryEntry[]` con `category`, `operation_type` (siempre `income`) y `total_amount`, ordenado por `total_amount` descendente. `CategoryEntry` no incluye `business_type`; el segmento lo define la solicitud.

**Calculo del porcentaje:**

- `total_grupo` = suma de `total_amount` de todas las filas devueltas por la solicitud del segmento.
- `porcentaje_fila` = `total_amount / total_grupo * 100`.
- Redondeo: a un decimal, mitad hacia arriba, y se muestra con el formato `"NN.N %"`. El calculo usa el valor sin redondear de `total_amount`.
- Si `total_grupo` es `0` o no hay filas, el porcentaje no se calcula: se muestra `"—"` y no se divide.
- La suma de porcentajes mostrados puede diferir de 100.0 por redondeo. Es esperado y no se corrige forzando los valores.
- Como `limit=20` es mayor que el numero de categorias validas (5), la API nunca trunca la lista: el denominador es el total real del segmento.

**Diferencias y resoluciones:**

- La API no devuelve porcentajes ni totales de grupo. Resolucion: calculo en cliente como se indica arriba. No se anade ningun endpoint.
- La API no devuelve B2B y B2C en una sola respuesta. Resolucion: dos solicitudes en paralelo; cada panel conserva su propia respuesta.

## 4. Pagina comparativa de ingresos B2B vs B2C (nueva)

**Objetivo:** comparar, mes a mes, los ingresos del segmento B2B frente al segmento B2C.

**Endpoint:** `GET /api/metrics/summary` con `group_by=month`, `operation_type=income` y `business_type` (una solicitud por segmento). Se lee el campo `income` de cada fila.

**Por que `summary` y no otro endpoint:**

- `summary` es la unica ruta con serie temporal por periodo, `group_by` y `business_type`.
- `comparison` no sirve: devuelve un neto por segmento frente a su periodo anterior, no una serie ni una diferencia B2B menos B2C.
- `categories/top` no tiene dimension temporal.

**Union en cliente:** las dos respuestas se unen por `period`. Si un periodo aparece solo en un segmento, el valor del otro segmento se toma como `0` y se indica en el tooltip como "sin movimientos". Este comportamiento es un supuesto (ver dudas).

**Diferencia con la API:** no existe una serie conjunta B2B/B2C. Resolucion: union en cliente, sin cambiar el backend.

## Estado de integracion en el dashboard

La pantalla principal actualmente solicita solo `GET /api/metrics` y calcula sus indicadores y series mensuales en el cliente. Las rutas de resumen, alertas, categorias y comparacion descritas aqui existen en el backend, pero no estan conectadas a esa pantalla.
