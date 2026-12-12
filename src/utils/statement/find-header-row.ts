import { normalizeLabel } from './normalize-label'
import type { StatementCell, StatementColumn, StatementColumnIndex } from './types'

export const HEADER_SCAN_LIMIT = 100

export interface HeaderRowMatch {
  rowIndex: number
  columnIndex: StatementColumnIndex
}

/** The first row within the first 100 that contains every template header. */
export function findHeaderRow(rows: StatementCell[][], columns: StatementColumn[]): HeaderRowMatch | null {
  const wanted = columns.map((column) => ({ role: column.role, label: normalizeLabel(column.header) }))
  const scanLimit = Math.min(rows.length, HEADER_SCAN_LIMIT)

  for (let rowIndex = 0; rowIndex < scanLimit; rowIndex++) {
    const cells = Array.from(rows[rowIndex] ?? [], normalizeLabel)
    if (!wanted.every((column) => cells.includes(column.label))) continue

    const columnIndex: StatementColumnIndex = {}
    for (const column of wanted) columnIndex[column.role] = cells.indexOf(column.label)
    return { rowIndex, columnIndex }
  }
  return null
}
