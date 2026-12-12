import type { StatementCell } from './types'

const LEADING_CURRENCY_RE = /^(-?)(?:₹|rs\.?|inr|\$|€|£)/i
const TRAILING_CURRENCY_RE = /(?:₹|rs\.?|inr)$/i
const NUMBER_RE = /^-?\d+(\.\d+)?$/

/**
 * Read an amount cell: a number, or text with comma grouping and currency symbols
 * ("₹1,23,456.78", "Rs. 500", "-250.00", "500 INR"). Returns null for blanks and non-amounts.
 * The sign is kept; callers decide what it means.
 */
export function parseAmountCell(value: StatementCell): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null

  const cleaned = value.replace(/[,\s]/g, '').replace(LEADING_CURRENCY_RE, '$1').replace(TRAILING_CURRENCY_RE, '')
  if (!NUMBER_RE.test(cleaned)) return null
  return Number(cleaned)
}
