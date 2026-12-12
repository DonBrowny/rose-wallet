import { formatCalendarDate } from './format-calendar-date'
import { parseDateText } from './parse-date-text'
import type { StatementCell } from './types'

// Excel serials for 1954-09-28 .. 2064-04-09: anything outside is not a statement date
export const MIN_EXCEL_SERIAL = 20000
export const MAX_EXCEL_SERIAL = 60000
const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30)
const DAY_MS = 86400000

function calendarDateFromDate(date: Date): string {
  // Spreadsheet readers hand dates over as UTC midnight or as local midnight; read the side that is midnight
  const isUtcMidnight = date.getUTCHours() === 0 && date.getUTCMinutes() === 0
  return isUtcMidnight
    ? formatCalendarDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
    : formatCalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

/**
 * Read a date cell as a calendar date (yyyy-MM-dd). Accepts a Date, an Excel serial
 * number in a sane range, or text in the template format. Returns null otherwise.
 */
export function parseDateCell(value: StatementCell, format: string): string | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : calendarDateFromDate(value)
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < MIN_EXCEL_SERIAL || value > MAX_EXCEL_SERIAL) return null
    const date = new Date(EXCEL_EPOCH_MS + Math.floor(value) * DAY_MS)
    return formatCalendarDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
  }
  if (typeof value === 'string' && value.trim()) return parseDateText(value, format)
  return null
}
