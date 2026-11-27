import type {
  BusinessType,
  GroupBy,
  OperationType,
} from "../src/lib/financial-types"

/**
 * Límites opcionales de fecha para filtrar movimientos y agregados.
 * Si una fecha está vacía, no se envía en la query (no se envía "undefined" ni null).
 * Ambos extremos son inclusivos. La API acepta cualquier fecha válida; la UI limita la selección a min_date..max_date de facets.
 */
export interface DateRangeFilter {
  /** Fecha inicial inclusiva. Formato YYYY-MM-DD. Opcional: omitida = sin límite inferior. */
  start_date?: string
  /** Fecha final inclusiva. Formato YYYY-MM-DD. Opcional: omitida = sin límite superior. La UI debe impedir start_date > end_date. */
  end_date?: string
}

/**
 * Parámetros de consulta del endpoint de alertas (GET /api/metrics/alerts).
 * Extiende DateRangeFilter.
 */
export interface AlertsParams extends DateRangeFilter {
  /**
   * Aumento relativo mínimo para emitir una alerta, como decimal (0.3 = 30 %).
   * Valores válidos en la API: número >= 0 sin máximo. Rango de producto (PM): 0.01 a 1.0 inclusive; por defecto 0.3.
   * La validación del rango de producto se hace en el cliente.
   */
  threshold?: number
  /**
   * Granularidad de los periodos. Valores válidos: "day" | "week" | "month". Por defecto "month".
   * Determina el formato de AlertEntry.period.
   */
  group_by?: GroupBy
  /** Segmento opcional. Valores válidos: "B2B" | "B2C". Omitido = todos los segmentos agregados. */
  business_type?: BusinessType
}

/**
 * Parámetros de consulta del endpoint de categorías principales (GET /api/metrics/categories/top).
 * Extiende DateRangeFilter.
 */
export interface TopCategoriesParams extends DateRangeFilter {
  /** Tipo de movimiento que se agrega. Valores válidos: "income" | "outcome". Por defecto "outcome" en la API; la comparativa de F3 envía "income". */
  operation_type?: OperationType
  /**
   * Número máximo de categorías a devolver. Entero entre 1 y 20 (la API rechaza otros valores con HTTP 422).
   * Por defecto 5. TypeScript solo expresa number; la validación de entero y rango se hace en el cliente.
   */
  limit?: number
  /**
   * Segmento consultado. Valores válidos: "B2B" | "B2C". Opcional en la API; la comparativa de F3 lo envía siempre, una solicitud por segmento.
   */
  business_type?: BusinessType
}
