import { parseAmountCell } from './parse-amount-cell'
import type { StatementCell, StatementRowAmount } from './types'

export const DEFAULT_CR_MARKER = 'CR'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function markerRegExp(marker: string): RegExp {
  return new RegExp(`${escapeRegExp(marker.trim())}\\s*$`, 'i')
}

/**
 * Read a single amount column (card statements). A value ending in the credit marker,
 * or a negative value, is a credit. A value ending in the debit marker (if the template
 * has one), or any other value, zero included, is a debit.
 * Returns null only when the cell holds no readable amount.
 */
export function splitAmount(
  value: StatementCell,
  crMarker: string = DEFAULT_CR_MARKER,
  drMarker?: string
): StatementRowAmount | null {
  if (typeof value !== 'string') {
    const amount = parseAmountCell(value)
    return amount === null ? null : { amount: Math.abs(amount), type: amount < 0 ? 'credit' : 'debit' }
  }

  const text = value.trim()
  const crRe = markerRegExp(crMarker)
  const drRe = drMarker ? markerRegExp(drMarker) : null
  const isCredit = crRe.test(text)
  const isDebit = !isCredit && drRe !== null && drRe.test(text)
  // Strip the marker before parsing: its punctuation ("Cr.", "Dr.") would corrupt the number
  const stripped = isCredit ? text.replace(crRe, '') : isDebit ? text.replace(drRe!, '') : text
  const amount = parseAmountCell(stripped)
  if (amount === null) return null
  return { amount: Math.abs(amount), type: isCredit || (!isDebit && amount < 0) ? 'credit' : 'debit' }
}
