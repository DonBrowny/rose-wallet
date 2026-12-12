import { cleanNarration } from './clean-narration'
import { findClosestHeaderRow } from './find-closest-header-row'
import { findHeaderRow } from './find-header-row'
import { hasUnreadableAmount } from './has-unreadable-amount'
import { isBlankCell } from './is-blank-cell'
import { parseDateCell } from './parse-date-cell'
import { readMeta } from './read-meta'
import { readRowAmount } from './read-row-amount'
import type {
  ParsedStatementRow,
  StatementCell,
  StatementColumnIndex,
  StatementParseResult,
  StatementTemplate,
  StatementWarning,
} from './types'
import { validateTemplate } from './validate-template'

function findRowAfterFooter(
  rows: StatementCell[][],
  footerRowIndex: number,
  columnIndex: StatementColumnIndex,
  template: StatementTemplate,
  dateFormat: string
): number | null {
  for (let rowIndex = footerRowIndex + 1; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex] ?? []
    if (!parseDateCell(row[columnIndex.date!], dateFormat)) continue
    if (readRowAmount(row, columnIndex, template) !== null) return rowIndex
  }
  return null
}

/**
 * Parse sheet rows (a 2D array of cells) into transactions with a template.
 * Pure: no file reading, no database. Never throws for bad input; a bad template
 * or a missing header row comes back as a typed error.
 */
export function parseStatementRows(rows: StatementCell[][], template: StatementTemplate): StatementParseResult {
  const problems = validateTemplate(template)
  if (problems.length > 0) return { ok: false, error: { code: 'invalid-template', problems } }

  const header = findHeaderRow(rows, template.columns)
  if (!header) {
    return { ok: false, error: { code: 'header-not-found', closest: findClosestHeaderRow(rows, template.columns) } }
  }

  const { rowIndex: headerRowIndex, columnIndex } = header
  const dateFormat = template.columns.find((column) => column.role === 'date')!.format!
  const parsed: ParsedStatementRow[] = []
  const warnings: StatementWarning[] = []
  let lastDate: string | null = null
  let footerRowIndex: number | null = null

  for (let rowIndex = headerRowIndex + 1; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex] ?? []
    const dateCell = row[columnIndex.date!]
    const ownDate = parseDateCell(dateCell, dateFormat)

    if (!ownDate && !isBlankCell(dateCell)) {
      // Non-date text in the date column: a separator before the first transaction, the footer after it
      if (parsed.length > 0) {
        footerRowIndex = rowIndex
        break
      }
      continue
    }
    if (ownDate) lastDate = ownDate

    const narration = cleanNarration(row[columnIndex.narration!])
    // A merged (empty) date cell inherits the last date, but only for rows with their own narration
    const date = ownDate ?? (narration ? lastDate : null)

    // Rows without an amount are spacers; they never end the table
    const amount = readRowAmount(row, columnIndex, template)
    if (amount === null) {
      if (date && hasUnreadableAmount(row, columnIndex)) {
        warnings.push({
          code: 'unreadable-amount',
          rowIndex,
          message: `Row ${rowIndex + 1} has an amount the template cannot read; it was skipped`,
        })
      }
      continue
    }
    if (!date) continue

    if (amount === 'ambiguous') {
      warnings.push({
        code: 'ambiguous-amount',
        rowIndex,
        message: `Row ${rowIndex + 1} has both a debit and a credit amount; it was skipped`,
      })
      continue
    }

    parsed.push({
      rowIndex,
      date,
      narration,
      ref:
        columnIndex.ref !== undefined && !isBlankCell(row[columnIndex.ref]) ? String(row[columnIndex.ref]).trim() : '',
      amount: amount.amount,
      type: amount.type,
    })
  }

  if (footerRowIndex !== null) {
    const strayRowIndex = findRowAfterFooter(rows, footerRowIndex, columnIndex, template, dateFormat)
    if (strayRowIndex !== null) {
      warnings.push({
        code: 'rows-after-footer',
        rowIndex: strayRowIndex,
        message: `The table ended at row ${footerRowIndex + 1}, but row ${strayRowIndex + 1} also looks like a transaction`,
      })
    }
  }

  return {
    ok: true,
    headerRowIndex,
    rows: parsed,
    meta: readMeta(rows, headerRowIndex, template.meta ?? []),
    warnings,
  }
}
