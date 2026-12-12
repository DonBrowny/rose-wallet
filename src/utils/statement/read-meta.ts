import { isBlankCell } from './is-blank-cell'
import { normalizeLabel } from './normalize-label'
import type { StatementCell, StatementMetaField } from './types'

// A cell holding only a separator (":" in "Account Name | : | Test User") is not a value
function hasValue(cell: StatementCell): boolean {
  return !isBlankCell(cell) && String(cell).replace(/[:\s]/g, '') !== ''
}

function valueAfterLabel(row: StatementCell[], cellIndex: number): string | null {
  const text = String(row[cellIndex]).trim()
  const colon = text.indexOf(':')
  const inline = colon === -1 ? '' : text.slice(colon + 1).trim()
  if (inline) return inline

  for (let i = cellIndex + 1; i < row.length; i++) {
    if (hasValue(row[i])) return String(row[i]).trim()
  }
  return null
}

function finalizeValue(field: string, value: string): string | null {
  if (field !== 'accountNumber') return value
  const digits = value.replace(/\D/g, '')
  return digits ? digits.slice(-4) : null
}

/**
 * Read labelled values from the rows above the header. A label cell is one whose text
 * starts with the label; its value is the text after ":" in that cell, or else the next
 * non-empty cell to the right. accountNumber keeps only its last 4 digits.
 */
export function readMeta(
  rows: StatementCell[][],
  headerRowIndex: number,
  fields: StatementMetaField[]
): Record<string, string> {
  const meta: Record<string, string> = {}

  for (const { field, label } of fields) {
    const wanted = normalizeLabel(label)
    search: for (let rowIndex = 0; rowIndex < headerRowIndex; rowIndex++) {
      const row = Array.from(rows[rowIndex] ?? [])
      for (let cellIndex = 0; cellIndex < row.length; cellIndex++) {
        if (isBlankCell(row[cellIndex]) || !normalizeLabel(row[cellIndex]).startsWith(wanted)) continue
        const raw = valueAfterLabel(row, cellIndex)
        const value = raw === null ? null : finalizeValue(field, raw)
        if (value === null) continue
        meta[field] = value
        break search
      }
    }
  }
  return meta
}
