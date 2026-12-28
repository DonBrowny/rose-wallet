import type { ImageLine, ImageWord } from '@/types/read-image'
import type { PaymentDirection } from '@/types/read-payment'
import {
  isDoubtful,
  lineBelow,
  phraseOf,
  textOf,
  valuesAt,
  wholeLine,
  wordsFrom,
  type ReceiptText,
} from './receipt-text'

export interface FoundParty {
  /** The other side of the payment. */
  merchant: ReceiptText | null
  isMerchantCertain: boolean
  direction: PaymentDirection | null
  isDirectionCertain: boolean
  /** The words that say it is money received. */
  received: ReceiptText | null
}

/** Google Pay's heading. With a colon, "To:" is a label further down. */
const HEADING = /^(To|From)\s+(?!upi id\b)(?=[\p{L}\d])/iu
const PAID_TO = /^(?:paid|sent|money sent|transferred) to\b[:\s]*/i
const RECEIVED_FROM = /^(?:money |payment )?received from\b[:\s]*/i
/** BHIM's. */
const BANKING_NAME = /^banking name\b[:\s]*/i
const TO = /^to\s*:\s*/i
const FROM = /^from\s*:\s*/i

/** Not "Payment received by …", the last step of a payment that the user made. */
const RECEIVED =
  /^(?:(?:money |payment |amount )?received|credited(?: account)?|(?:you )?received (?:₹|rs|inr|from).*)$/
const PAID = /^(?:paid|money sent|sent|paid successfully|debited account)$/

/** Under a name, a phone number, a UPI ID, an amount or a label is no more of the name. */
const IS_NO_NAME = /^\+|[@:₹]|(?:\d.*){4}/

/** A name in the heading can take more than one line. */
function headingName(line: ImageLine, start: number, lines: readonly ImageLine[], end: number): ReceiptText {
  const parts = [{ line, words: wordsFrom(line, start).words }]
  for (let next = lineBelow(line, lines); next; next = lineBelow(next, lines)) {
    const isAlike = Math.abs(next.box.height - line.box.height) <= 0.4 * line.box.height
    const isClose = next.box.y - (parts[parts.length - 1].line.box.y + line.box.height) <= line.box.height
    if (next.box.y >= end || !isAlike || !isClose || IS_NO_NAME.test(next.text)) break
    parts.push({ line: next, words: next.words })
  }
  return textOf(parts)
}

/** The name at a label, without what stands under it. */
function nameAt(label: RegExp, lines: readonly ImageLine[]): ReceiptText | null {
  const value = valuesAt(label, lines).find(({ text }) => /\p{L}/u.test(text))
  if (!value) return null
  const end = value.lines.findIndex((line, i) => i > 0 && IS_NO_NAME.test(line.text))
  if (end < 0) return value
  return textOf(value.lines.slice(0, end).map((line) => ({ line, words: line.words })))
}

/** By the whole word: the reader often doubts a single letter, most of all in capitals. */
function isWordInDoubt({ confidence, characters }: ImageWord): boolean {
  const known = characters.flatMap((character) => character.confidence ?? [])
  const middle = known.reduce((sum, each) => sum + each, 0) / known.length
  return isDoubtful({ confidence }) || (known.length > 0 && isDoubtful({ confidence: middle }))
}

/** The bank in "ASHA VERMA (Axis Bank)" is not of the name. */
function withoutBank(text: ReceiptText): ReceiptText {
  const end = text.words.findIndex((word) => word.text.startsWith('('))
  return end < 0 ? text : textOf([{ line: text.lines[0], words: text.words.slice(0, end) }])
}

/**
 * Who was paid, or who sent the money. `end` is where the amount or the status is: a heading stands above it.
 */
export function findParty(lines: readonly ImageLine[], end: number): FoundParty {
  const heading = lines.find((line) => line.box.y < end && HEADING.test(line.text))
  const [, toOrFrom] = heading?.text.match(HEADING) ?? []
  const paidTo = nameAt(PAID_TO, lines)
  const receivedFrom = nameAt(RECEIVED_FROM, lines)

  const receivedLine = lines.find((line) => RECEIVED.test(phraseOf(line)) || RECEIVED_FROM.test(line.text))
  const isFrom = toOrFrom?.toLowerCase() === 'from'
  const saysReceived = isFrom || receivedLine !== undefined
  const saysPaid =
    (heading !== undefined && !isFrom) || paidTo !== null || lines.some((line) => PAID.test(phraseOf(line)))
  const direction = saysReceived ? 'received' : saysPaid ? 'paid' : null

  const named = heading
    ? headingName(heading, heading.text.match(HEADING)![0].length, lines, end)
    : (nameAt(BANKING_NAME, lines) ?? (direction === 'received' ? receivedFrom : paidTo))
  // Google Pay says it once more, in capitals and with the name at the bank.
  const again = nameAt(direction === 'received' ? FROM : TO, lines)

  return {
    merchant: named ?? (again && withoutBank(again)),
    // No sample shows how a long name goes on in the next line.
    isMerchantCertain: named !== null && named.lines.length === 1 && !named.words.some(isWordInDoubt),
    direction,
    isDirectionCertain: direction !== null && saysReceived !== saysPaid,
    received: receivedLine ? wholeLine(receivedLine) : isFrom ? wholeLine(heading!) : null,
  }
}
