import type {
  BusinessType,
  Category,
  OperationType,
} from "../src/lib/financial-types"

/** Facetas disponibles para construir filtros de métricas. Respuesta de GET /api/metrics/facets. */
export interface FacetsResponse {
  /** Tipos de operación presentes en los datos. Valores válidos: "income" | "outcome". */
  operation_types: OperationType[]
  /** Segmentos de negocio presentes en los datos. Valores válidos: "B2B" | "B2C". */
  business_types: BusinessType[]
  /** Categorías presentes en los datos, sin separar por segmento ni por operación. Valores válidos: "suppliers" | "sales" | "operational" | "administrative" | "others". */
  categories: Category[]
  /** Fecha más antigua de los movimientos. Formato YYYY-MM-DD (ISO 8601, sin hora). */
  min_date: string
  /** Fecha más reciente de los movimientos. Formato YYYY-MM-DD (ISO 8601, sin hora). */
  max_date: string
}

/**
 * Fila de alerta para un periodo cuyo gasto supera la media del umbral configurado.
 * Respuesta de GET /api/metrics/alerts. Solo aparecen periodos con una media previa calculable.
 */
export interface AlertEntry {
  /** Periodo agregado. Formato según group_by: YYYY-MM-DD (day), YYYY-Www (week, semana ISO) o YYYY-MM (month). */
  period: string
  /** Gasto total (outcome) del periodo, en USD. Número >= 0, sin redondeo adicional en cliente. */
  outcome_total: number
  /**
   * Promedio del gasto de los periodos anteriores considerados, en USD. Número > 0 (solo se emiten filas con baseline > 0).
   * Nota: el backend actual promedia todos los periodos anteriores; el PM pide la media móvil de los 3 anteriores (desajuste D4, pendiente).
   */
  baseline_average: number
  /**
   * Aumento relativo respecto a baseline_average, como decimal. 0.3 equivale a 30 %.
   * Número mayor que el umbral aplicado (comparación estricta), redondeado a 4 decimales por la API.
   */
  increase_ratio: number
}

/** Lista de alertas del periodo consultado. Puede ser [] si ningún periodo supera el umbral; [] no es un error. */
export type AlertsResponse = AlertEntry[]

/**
 * Fila agregada de una categoría principal para un tipo de operación y un segmento.
 * Respuesta de GET /api/metrics/categories/top. El segmento lo define la solicitud, no la fila.
 */
export interface CategoryEntry {
  /** Categoría de la operación. Valores válidos: "suppliers" | "sales" | "operational" | "administrative" | "others". */
  category: Category
  /** Tipo de operación agregado. Valores válidos: "income" | "outcome". */
  operation_type: OperationType
  /** Importe agregado de la categoría, en USD. Número >= 0, redondeado a 2 decimales por la API. */
  total_amount: number
}

/**
 * Lista ordenada de categorías principales de una consulta.
 * Ordenada por total_amount descendente; longitud <= limit solicitado.
 */
export type TopCategoriesResponse = CategoryEntry[]
