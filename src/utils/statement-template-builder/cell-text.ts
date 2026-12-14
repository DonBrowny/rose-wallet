import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { isBlankCell } from '@/utils/statement/is-blank-cell'
import type { StatementCell } from '@/utils/statement/types'

/** A cell as one line of text for a preview: dates as "5 Mar 2026", whitespace collapsed. */
export function cellText(cell: StatementCell): string {
  if (cell instanceof Date) return Number.isNaN(cell.getTime()) ? '' : formatDayMonthYear(cell)
  if (isBlankCell(cell)) return ''
  return String(cell).replace(/\s+/g, ' ').trim()
}

/** The first non-blank values of a column below the header row, as text. */
export function columnSamples(
  rows: StatementCell[][],
  headerRowIndex: number,
  columnIndex: number,
  limit = 3
): string[] {
  const samples: string[] = []
  for (let rowIndex = headerRowIndex + 1; rowIndex < rows.length && samples.length < limit; rowIndex++) {
    const text = cellText(rows[rowIndex]?.[columnIndex])
    // Skip separator rows such as "********"
    if (text && /[\p{L}\p{N}]/u.test(text)) samples.push(text)
  }
  return samples
}
