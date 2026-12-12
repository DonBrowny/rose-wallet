import { MAX_EXCEL_SERIAL, MIN_EXCEL_SERIAL } from './parse-date-cell'
import type { StatementCell } from './types'

/** Digits split by one of / - . into three parts, e.g. "02/04/24", "2024-04-02". Captures: part, separator, part, part. */
export const DATE_TEXT_RE = /^(\d{1,4})([/.-])(\d{1,2})\2(\d{1,4})$/

/**
 * Whether a cell looks like a date without knowing its format: a Date, a whole-number
 * Excel serial in the range parseDateCell reads, or date-shaped text.
 */
export function isDateShapedCell(value: StatementCell): boolean {
  if (value instanceof Date) return !Number.isNaN(value.getTime())
  if (typeof value === 'number')
    return Number.isInteger(value) && value >= MIN_EXCEL_SERIAL && value <= MAX_EXCEL_SERIAL
  return typeof value === 'string' && DATE_TEXT_RE.test(value.trim())
}
