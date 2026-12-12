import { HEADER_SCAN_LIMIT } from './find-header-row'
import { isAmountShapedCell } from './is-amount-shaped-cell'
import { isBlankCell } from './is-blank-cell'
import { isDateShapedCell } from './is-date-shaped-cell'
import type { StatementCell } from './types'

const MIN_HEADER_CELLS = 3
/** Rows allowed between a header and its first data row (e.g. a "*****" separator). */
const MAX_ROWS_BEFORE_DATA = 3

export interface HeaderRowCandidate {
  rowIndex: number
  /** Header text by column index, '' for a blank cell, so a column can be mapped by its index. */
  cells: string[]
  /** Rows with a date and an amount under the header, up to the next header-like row. */
  dataRowCount: number
}

function isHeaderLabel(cell: StatementCell): boolean {
  return typeof cell === 'string' && /\p{L}/u.test(cell) && !isAmountShapedCell(cell)
}

/** Several non-empty cells, all of them text labels. */
function isHeaderLike(row: StatementCell[]): boolean {
  const filled = row.filter((cell) => !isBlankCell(cell))
  return filled.length >= MIN_HEADER_CELLS && filled.every(isHeaderLabel)
}

/** A date-shaped cell and an amount-shaped cell in different columns. */
function isDataRow(row: StatementCell[]): boolean {
  const dateColumns = row.flatMap((cell, i) => (isDateShapedCell(cell) ? [i] : []))
  if (dateColumns.length === 0) return false
  return row.some((cell, i) => isAmountShapedCell(cell) && dateColumns.some((dateColumn) => dateColumn !== i))
}

function countDataRows(rows: StatementCell[][], headerRowIndex: number): number {
  let count = 0
  for (let rowIndex = headerRowIndex + 1; rowIndex < rows.length; rowIndex++) {
    const row = Array.from(rows[rowIndex] ?? [])
    if (isDataRow(row)) count++
    else if (count === 0 && rowIndex - headerRowIndex > MAX_ROWS_BEFORE_DATA) return 0
    else if (isHeaderLike(row)) break
  }
  return count
}

/**
 * Rows within the first 100 that look like a table header, for a sheet no template
 * matches: several text cells, with rows holding a date and an amount close below.
 * Most data rows first, then top to bottom.
 */
export function findHeaderRowCandidates(rows: StatementCell[][]): HeaderRowCandidate[] {
  const scanLimit = Math.min(rows.length, HEADER_SCAN_LIMIT)
  const candidates: HeaderRowCandidate[] = []

  for (let rowIndex = 0; rowIndex < scanLimit; rowIndex++) {
    const row = Array.from(rows[rowIndex] ?? [])
    if (!isHeaderLike(row)) continue
    const dataRowCount = countDataRows(rows, rowIndex)
    if (dataRowCount === 0) continue
    candidates.push({
      rowIndex,
      cells: row.map((cell) => (isBlankCell(cell) ? '' : String(cell).trim())),
      dataRowCount,
    })
  }
  return candidates.sort((a, b) => b.dataRowCount - a.dataRowCount || a.rowIndex - b.rowIndex)
}
