import { HEADER_SCAN_LIMIT } from './find-header-row'
import { isBlankCell } from './is-blank-cell'
import { normalizeLabel } from './normalize-label'
import type { StatementCell, StatementColumn, StatementHeaderCandidate } from './types'

/**
 * When no row holds every header, the row that holds the most, with its cells,
 * so a template can be fixed against the real statement in one go.
 */
export function findClosestHeaderRow(
  rows: StatementCell[][],
  columns: StatementColumn[]
): StatementHeaderCandidate | null {
  const labels = columns.map((column) => normalizeLabel(column.header))
  const scanLimit = Math.min(rows.length, HEADER_SCAN_LIMIT)
  let best: StatementHeaderCandidate | null = null

  for (let rowIndex = 0; rowIndex < scanLimit; rowIndex++) {
    const row = Array.from(rows[rowIndex] ?? [])
    const cells = row.map(normalizeLabel)
    const matched = labels.filter((label) => cells.includes(label)).length
    if (matched === 0 || (best && matched <= best.matched)) continue

    best = {
      rowIndex,
      matched,
      total: labels.length,
      cells: row.filter((cell) => !isBlankCell(cell)).map((cell) => String(cell).trim()),
    }
  }
  return best
}
