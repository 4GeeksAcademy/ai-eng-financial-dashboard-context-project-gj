# Funcionalidad 3: Vista comparativa B2B vs B2C (especificacion vigente)

> **Estado:** solo especificacion. En esta iteracion no hay componentes React ni llamadas a la API implementadas.

Este documento reemplaza las secciones 3 y 4 de `components.md` y las filas de F3 de `dashboard-api-alignment.md`. Los requisitos del PM son la fuente de verdad.

## Requisitos del PM

> Crea una nueva pagina en el dashboard para comparar el rendimiento de ingresos entre las dos lineas de negocio: B2B y B2C. La vista tiene dos secciones en paralelo. Cada seccion muestra una tabla con las 5 categorias de ingreso principales de esa linea de negocio, mostrando nombre de categoria, total de ingresos y porcentaje sobre el total del grupo. Bajo ambas secciones, un unico grafico compara visualmente el total de ingresos de B2B frente a B2C. El usuario puede filtrar la comparativa por un rango de fechas (mismo formato YYYY-MM-DD). Las categorias disponibles para cada grupo deben obtenerse del endpoint de facetas.
>
> Endpoints relevantes: `GET /api/metrics/categories/top?operation_type=income&limit=5` y `GET /api/metrics/facets`.

## Tabla de requisitos

| Requisito del PM | Estado de la especificacion | Diferencia con la API | Resolucion |
| --- | --- | --- | --- |
| Pagina nueva para comparar B2B y B2C | Especificada como vista `IncomeComparisonPage`, abierta desde un boton del dashboard y con boton "Volver al dashboard" | El proyecto no tiene enrutador | Cambio de vista dentro de `App` (estado `view`). Sin dependencias nuevas. Si el PM quiere URL propia, se requiere aprobar `react-router` |
| Dos secciones en paralelo (B2B y B2C) | Especificada: dos `IncomeCategoryPanel` lado a lado | La API devuelve un solo `business_type` por solicitud | Dos solicitudes en paralelo a `categories/top` |
| Top 5 categorias de ingreso por linea | Especificada: `operation_type=income&limit=5&business_type=<segmento>` | Ninguna. `limit` admite 1 a 20 | Se usa `limit=5` tal como pide el PM |
| Nombre de categoria, total de ingresos y porcentaje sobre el total del grupo | Especificada en cada tabla. Porcentaje = `total / suma del grupo * 100`, con un decimal | La API no calcula porcentajes | Calculo en cliente (`comparison-utils.ts`). Con `limit=5`, la suma cubre todas las categorias del grupo, porque solo existen 5 |
| Un unico grafico que compara el total B2B frente a B2C, bajo las dos secciones | Especificada con `B2BvsB2CIncomeChart` (barras: total B2B y total B2C) | Ninguna | Usa los mismos totales de las tablas, sin consultas extra |
| Filtro por rango de fechas `YYYY-MM-DD` | Especificada con `DateRangeFilter` (inputs `date`, boton "Todo el periodo", validacion inicio <= fin). Se aplica a las dos solicitudes y al grafico | Ninguna | Rango enviado como `start_date` y `end_date` |
| Categorias disponibles por grupo desde facetas | **Parcial.** Facetas se consulta y da los limites de fecha y el catalogo de categorias (`categories`). Las filas de cada grupo salen de `categories/top` | `GET /api/metrics/facets` devuelve categorias globales, sin separar por segmento ni por tipo de operacion. No puede dar las categorias de ingreso de B2B ni de B2C | Facetas actua como catalogo: las filas de `categories/top` se filtran a las categorias del catalogo. Lo que solo puede decidir el PM: si acepta esta resolucion o quiere otro origen de categorias |

## Comportamiento

### Datos

- Al abrir la pagina se consulta `GET /api/metrics/facets` (limites de fecha y catalogo).
- Por cada segmento se consulta `GET /api/metrics/categories/top?operation_type=income&limit=5&business_type=<B2B|B2C>`, con `start_date` y `end_date` si estan definidos.
- Las dos solicitudes se lanzan en paralelo. Cada una tiene su propio estado (carga, vacio, error y reintento).

### Calculo

- `total_grupo` = suma de `total_amount` de las filas devueltas para ese segmento.
- `porcentaje_fila` = `total_amount / total_grupo * 100`, con un decimal y formato `NN.N %`. Si `total_grupo` es 0, se muestra `—`.
- Las filas se ordenan por total descendente.

### Estados

| Componente | Carga | Vacio | Error |
| --- | --- | --- | --- |
| `IncomeCategoryPanel` (cada segmento) | Esqueleto de tres filas | "No hay ingresos B2B/B2C en el periodo seleccionado." | Mensaje y boton "Reintentar" solo en ese segmento |
| `B2BvsB2CIncomeChart` | Esqueleto del grafico | "No hay ingresos en el periodo seleccionado." (ambos totales en 0) | Si falla cualquiera de los dos segmentos, error completo sin grafico parcial |
| `DateRangeFilter` | "Cargando rango disponible..." | — | "Rango no disponible" (los inputs siguen activos) |

- Si el rango es invalido (inicio posterior al fin), no se consulta y se muestra el error junto al filtro. Las secciones muestran "Corrige el rango de fechas para ver los ingresos.".

### Navegacion

- Desde el dashboard, el boton "Comparativa de ingresos B2B vs B2C" abre la vista.
- Desde la vista, "Volver al dashboard" regresa a la pantalla principal.

## Componentes

| Archivo | Responsabilidad |
| --- | --- |
| `src/pages/income-comparison-page.tsx` | Contenedor: facetas, rango, dos solicitudes y composicion de la vista |
| `src/components/dashboard/date-range-filter.tsx` | Inputs de fecha inicio/fin, rango disponible y validacion |
| `src/components/dashboard/income-category-panel.tsx` | Tabla de top 5 de un segmento con porcentaje |
| `src/components/dashboard/b2b-vs-b2c-income-chart.tsx` | Grafico unico de totales B2B frente a B2C |
| `src/lib/comparison-utils.ts` | Porcentajes, ordenacion, etiquetas y validacion del rango (con pruebas) |

## Convenciones del codigo existente

Revisadas antes de redactar esta spec: `README.md`, `README.es.md`, `memory-bank/` (estado-actual, progress), `verification.md`, `.agents/rules/financial-dashboard.md`, `.agents/skills/accessibility/SKILL.md`, `frontend/src/App.tsx`, `frontend/src/components/dashboard/income-outcome-chart.tsx`, `frontend/src/index.css` y `frontend/vite.config.ts`. **No existe una carpeta `/docs` en el repositorio.**

- **Llamadas a la API:** igual que `App.tsx`, las URLs se construyen con `const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ""` y rutas relativas `${API_BASE_URL}/api/...`. En desarrollo, Vite reenvia `/api` al backend.
- **Carga:** `Card` con `Skeleton`, como en `IncomeOutcomeChart`. El estado de carga de cada panel y del grafico usa `role="status"` con `aria-label`.
- **Error:** bloque con `role="alert"` y boton "Reintentar", igual que el banner de `App.tsx`.
- **Grafico accesible:** seguir el patron de `IncomeOutcomeChart`: el contenedor visual va en `<div aria-hidden="true">` y los valores se repiten en una tabla `<table className="sr-only">` con `<caption>`. En lugar de `role="img"` en el contenedor, la tabla sr-only transmite los datos.
- **Colores:** las barras usan `var(--chart-1)` (B2B) y `var(--chart-2)` (B2C). No usar `--chart-income` ni `--chart-outcome`, porque esos tokens significan ingreso y gasto en el resto del dashboard. Los valores de tema estan en `index.css`, con variantes claro y oscuro.
- **Moneda:** importes con `formatCurrency` (USD, sin decimales). Los ejes pueden usar el mismo formato o abreviarse como en `IncomeOutcomeChart` (`$Xk`), pero el tooltip y la tabla usan el formato completo.
- **Fechas:** los periodos del dashboard se etiquetan con `formatMonthYearLabel` (en-US). El rango de fechas se envia en `YYYY-MM-DD`.
- **Tema:** la pagina usa `dark` como `App.tsx` y reutiliza `bg-background`, `text-foreground` y `border-border`.

## Accesibilidad y responsive

- Tablas con `<caption>`, `th scope` y totales en `tfoot`.
- Grafico: contenedor visual con `aria-hidden="true"` y tabla `sr-only` equivalente con los totales de B2B y B2C.
- Los paneles pasan de columna unica a dos columnas desde `lg`.
- Los controles tienen foco visible y el error de rango usa `role="alert"`.
- Contraste del texto y de las barras segun el tema; no depender solo del color, la leyenda y la tabla identifican cada segmento.

## Pruebas requeridas

- **Unitarias (Vitest):** `comparison-utils.ts` — porcentaje sobre el total del grupo, grupo sin ingresos (`—`), orden por total, validacion de rango (inicio <= fin).
- **Componentes (Vitest + Testing Library, con `fetch` mockeado):** la memoria del proyecto indica que la cobertura actual solo cubre utilidades; los cambios de estados de carga, error, fetch e interaccion requieren pruebas de componente. Casos: carga, vacio, error con reintento, rango invalido sin peticion, y que las dos solicitudes usan `business_type=B2B` y `B2C`.
- **Integracion:** `GET /api/metrics/categories/top` con `operation_type=income`, `limit=5` y `business_type`, mas `GET /api/metrics/facets`, contra el backend (`backend/tests/test_routes.py` ya usa `TestClient`).

## Supuestos y dudas abiertas para el PM

1. **Categorias por grupo:** el PM pidio obtenerlas de facetas, pero facetas no las separa por segmento. Se usa `categories/top` y facetas como catalogo. ¿Se acepta?
2. **Enrutado:** la pagina es una vista dentro de la misma aplicacion. ¿Se requiere URL propia (`react-router`)?
3. **Grafico:** barras de totales B2B y B2C (requisito literal). ¿Quiere mantener la serie mensual de la version anterior como segunda vista?
4. **Datos actuales:** en los datos generados, los ingresos solo tienen `sales` y `others`, por lo que cada tabla mostrara como maximo dos filas.
5. **Filtro de la pagina:** el rango de esta vista es independiente del rango del dashboard principal. ¿Debe compartirse?
