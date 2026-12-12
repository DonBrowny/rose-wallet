import { parseAmountCell } from './parse-amount-cell'
import { splitAmount } from './split-amount'
import type { StatementCell, StatementColumnIndex, StatementRowAmount, StatementTemplate } from './types'

function absoluteAmount(value: StatementCell): number | null {
  const amount = parseAmountCell(value)
  return amount === null ? null : Math.abs(amount)
}

/**
 * Read a row's amount and direction. Returns null when the amount cells are blank,
 * and 'ambiguous' when both the debit and the credit column hold a non-zero amount.
 * Banks that fill the unused column with 0.00 are read by the non-zero side; a row whose
 * only amounts are zeros is a ₹0 row, typed by the column holding the zero (debit when both do).
 */
export function readRowAmount(
  row: StatementCell[],
  columnIndex: StatementColumnIndex,
  template: StatementTemplate
): StatementRowAmount | 'ambiguous' | null {
  if (columnIndex.amount !== undefined) {
    const amountColumn = template.columns.find((column) => column.role === 'amount')
    return splitAmount(row[columnIndex.amount], amountColumn?.crMarker, amountColumn?.drMarker)
  }

  const debit = columnIndex.debit !== undefined ? absoluteAmount(row[columnIndex.debit]) : null
  const credit = columnIndex.credit !== undefined ? absoluteAmount(row[columnIndex.credit]) : null
  if (debit && credit) return 'ambiguous'
  if (debit) return { amount: debit, type: 'debit' }
  if (credit) return { amount: credit, type: 'credit' }
  if (debit === 0) return { amount: 0, type: 'debit' }
  if (credit === 0) return { amount: 0, type: 'credit' }
  return null
}
