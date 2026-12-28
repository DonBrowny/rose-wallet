import type { ImageLine } from '@/types/read-image'
import type { PaymentStatus } from '@/types/read-payment'
import { phraseOf, wholeLine, type ReceiptText } from './receipt-text'

export interface FoundStatus {
  status: PaymentStatus
  text: ReceiptText
  /** Every line that says the same. */
  lines: ImageLine[]
  /** False when anything on the receipt speaks of a payment that did not go through, or not yet. */
  isCertain: boolean
}

const THE_PAYMENT = '(?:your |the )?(?:upi )?(?:payment|transaction|transfer|money transfer)\\b'
const FAILED = 'failed|unsuccessful|declined|rejected|cancelled|canceled|expired|reversed|refunded'
const PENDING = 'pending|processing|in progress|on hold|delayed'
const COMPLETED = 'completed|complete|successful|success|successfully|done'

/** The words alone, or a sentence about the payment that ends with them. */
const says = (words: string, alone = words) => new RegExp(`^(?:(?:${alone})|${THE_PAYMENT}.*\\b(?:${words}))$`)
/** Or one that goes on after them: "Transaction declined by bank". Not for a completed one: "complete in 3 days". */
const saysAtOnce = (words: string) => new RegExp(`^${THE_PAYMENT}(?: (?:is|was|has|been))* (?:${words})\\b`)

const IS_FAILED = [says(FAILED), saysAtOnce(FAILED)]
const IS_PENDING = [says(PENDING), saysAtOnce(PENDING)]
const IS_COMPLETED = says(COMPLETED, `${COMPLETED}|paid|paid successfully|sent|received|money (?:sent|received)`)

/** "Not yet completed", "couldn’t be completed", "yet to be completed". */
const NEGATED = /\b(?:not|cannot|never|without|unable|yet|to be)\b|n['’]t\b/
const LATER = /\b(?:yet|to be)\b/

/** What may still happen: "If the payment fails, it will be refunded". */
const NOT_YET = /\b(?:if|may|might|will|in case|when)\b/

/**
 * A receipt of a completed payment has none of these, whatever they are said of. A name or a note that has one costs the
 * user a tap.
 */
const TROUBLE =
  /\b(?:not|cannot|never|unable|yet|to be|fail\w*|unsuccess\w*|declin\w*|reject\w*|cancel\w*|expir\w*|revers\w*|refund\w*|returned|pending|processing|in progress|on hold|delay\w*|wait\w*|scheduled|incomplete|disput\w*|retry|try again|time[ds]? ?out|(?:credited|sent|paid) back|charge ?back|review|wrong|errors?|block\w*|stuck|longer|will be)\b|n['’]t\b/i

function statusOfSentence(sentence: string): PaymentStatus | null {
  if (NOT_YET.test(sentence)) return null
  if (NEGATED.test(sentence)) {
    // Nothing that is said with a "not" is completed.
    const isOfPayment = IS_COMPLETED.test(sentence) || new RegExp(`^(?:not|yet to be) (?:${COMPLETED})$`).test(sentence)
    return isOfPayment ? (LATER.test(sentence) ? 'pending' : 'failed') : null
  }
  if (IS_FAILED.some((pattern) => pattern.test(sentence))) return 'failed'
  if (IS_PENDING.some((pattern) => pattern.test(sentence))) return 'pending'
  return IS_COMPLETED.test(sentence) ? 'completed' : null
}

// What did not happen goes first: a payment that did not go through can have steps that did.
const ORDER = ['failed', 'pending', 'completed'] as const

/**
 * What became of the payment, in the words of the receipt. `lines` has nothing that the user wrote as a remark.
 */
export function findStatus(lines: readonly ImageLine[]): FoundStatus | null {
  const found = lines.flatMap((line) =>
    phraseOf(line)
      .split(/[.!;]\s+/)
      .flatMap((sentence) => {
        const status = statusOfSentence(sentence)
        return status ? [{ status, text: wholeLine(line) }] : []
      })
  )
  const isInTrouble = lines.some(({ text }) => TROUBLE.test(text))
  for (const status of ORDER) {
    const first = found.find((each) => each.status === status)
    if (first) {
      const isTheOnlyOne = found.every((each) => each.status === status)
      const lines = found.filter((each) => each.status === status).flatMap((each) => each.text.lines)
      return { ...first, lines, isCertain: isTheOnlyOne && (status !== 'completed' || !isInTrouble) }
    }
  }
  return null
}
