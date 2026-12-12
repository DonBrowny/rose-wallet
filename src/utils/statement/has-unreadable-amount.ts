import type { StatementCell, StatementColumnIndex } from './types'

const AMOUNT_ROLES = ['debit', 'credit', 'amount'] as const

/**
 * True when an amount cell holds text with digits. Call it for a row whose amount could not
 * be read: such a cell is an amount in a format the template does not cover (e.g. "1,299.00 Dr."
 * without a drMarker), not a blank or a placeholder like "-".
 */
export function hasUnreadableAmount(row: StatementCell[], columnIndex: StatementColumnIndex): boolean {
  return AMOUNT_ROLES.some((role) => {
    const index = columnIndex[role]
    if (index === undefined) return false
    const cell = row[index]
    return typeof cell === 'string' && /\d/.test(cell)
  })
}
