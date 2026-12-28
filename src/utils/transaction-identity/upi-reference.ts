import type { TransactionSource } from '@/db/schema'
import { matchableReferenceNumber } from './matchable-reference-number'

const LENGTH = 12
const SAYS_UPI = /\b(?:UPI|VPA)\b/i
/** Bank transfers that are not UPI. An IMPS reference has 12 digits too. */
const SAYS_TRANSFER = /\b(?:IMPS|NEFT|RTGS)\b/i
/** Other ways to pay, unless UPI is named with them, as for a credit card on UPI. */
const SAYS_OTHER = /\b(?:card|cheque|chq|POS|ATM|ACH|NACH)\b/i

export interface UpiReferenceInput {
  /** As it is stored: without its leading zeros. */
  refNumber: string | null
  source: TransactionSource
  /** What brought the payment or was linked to it: the message, the statement line. */
  texts: readonly (string | undefined)[]
}

/**
 * The payment's UPI reference, with the 12 digits the receipt shows; null when the stored number is another one (NEFT,
 * RTGS, IMPS, a card). A statement has numbers of 12 digits beside lines of every kind, so its line has to name UPI. In a
 * message that names no way to pay, and for a typed expense, all 12 digits are enough.
 */
export function upiReference({ refNumber, source, texts }: UpiReferenceInput): string | null {
  const digits = matchableReferenceNumber(refNumber)
  if (!digits) return null
  // Only UPI apps' receipts are read.
  if (source !== 'screenshot') {
    const text = texts.filter(Boolean).join('\n')
    if (SAYS_TRANSFER.test(text)) return null
    const isEnough = source !== 'statement' && digits.length === LENGTH && !SAYS_OTHER.test(text)
    if (!SAYS_UPI.test(text) && !isEnough) return null
  }
  return digits.padStart(LENGTH, '0')
}
