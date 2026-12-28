import type { PaymentStatus } from '@/types/read-payment'
import type { ImageLine } from '@/types/read-image'
import { phraseOf, wholeLine, type ReceiptText } from './receipt-text'

export interface FoundStatus {
  status: PaymentStatus
  text: ReceiptText
  /** False when the receipt also says something else: one step done, another one not. */
  isCertain: boolean
}

const THE_PAYMENT = '(?:your |the )?(?:upi )?(?:payment|transaction|transfer|money transfer)\\b'
const FAILED = 'failed|unsuccessful|declined|rejected|cancelled|canceled|expired|reversed|refunded|not completed'
const PENDING = 'pending|processing|in progress|on hold|delayed'
const COMPLETED = 'completed|complete|successful|success|successfully|done'

/** The words alone, or a sentence about the payment that ends with them. */
const says = (words: string, alone = words) => new RegExp(`^(?:(?:${alone})|${THE_PAYMENT}.*\\b(?:${words}))$`)

// In this order: "not completed" ends with "completed".
const WORDS: [PaymentStatus, RegExp][] = [
  ['failed', says(FAILED)],
  ['pending', says(PENDING)],
  ['completed', says(COMPLETED, `${COMPLETED}|paid|paid successfully|sent|received|money (?:sent|received)`)],
]

/** What may still happen: "If the payment fails, it will be refunded". */
const NOT_YET = /\b(if|may|might|will|in case|when)\b/

function statusIn(line: ImageLine): PaymentStatus | null {
  const phrase = phraseOf(line)
  if (NOT_YET.test(phrase)) return null
  return WORDS.find(([, pattern]) => pattern.test(phrase))?.[0] ?? null
}

/**
 * What became of the payment, in the words of the receipt. One that failed or is pending goes before one that is
 * completed: a payment that did not go through can have steps that did. `lines` has nothing that the user wrote.
 */
export function findStatus(lines: readonly ImageLine[]): FoundStatus | null {
  const found = lines.flatMap((line) => {
    const status = statusIn(line)
    return status ? [{ status, text: wholeLine(line) }] : []
  })
  for (const [status] of WORDS) {
    const first = found.find((each) => each.status === status)
    if (first) return { ...first, isCertain: found.every((each) => each.status === status) }
  }
  return null
}
