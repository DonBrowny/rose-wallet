import { parseAmountCell } from './parse-amount-cell'
import type { StatementCell, StatementRowAmount } from './types'

export const DEFAULT_CR_MARKER = 'CR'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Read a single amount column (card statements). A value ending in the credit marker,
 * or a negative value, is a credit; any other value, zero included, is a debit.
 * Returns null only when the cell holds no amount.
 */
export function splitAmount(value: StatementCell, crMarker: string = DEFAULT_CR_MARKER): StatementRowAmount | null {
  const markerRe = new RegExp(`${escapeRegExp(crMarker.trim())}\\s*$`, 'i')
  const hasMarker = typeof value === 'string' && markerRe.test(value.trim())
  // Strip the marker before parsing: its punctuation ("Cr.") would corrupt the number
  const amount = parseAmountCell(hasMarker ? (value as string).trim().replace(markerRe, '') : value)
  if (amount === null) return null
  return { amount: Math.abs(amount), type: hasMarker || amount < 0 ? 'credit' : 'debit' }
}
