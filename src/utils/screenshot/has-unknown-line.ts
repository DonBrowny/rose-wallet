import type { ScreenshotApp } from '@/db/schema'
import type { ImageLine } from '@/types/read-image'
import { lineBelow, phraseOf } from './receipt-text'

/** The part of a receipt that says what became of the payment, by the lines before and after it. */
const PARTS: Record<Exclude<ScreenshotApp, 'unknown'>, { from: RegExp | null; to: RegExp; own: RegExp }> = {
  // Under the amount: the button, the status, the date, the account, and what the receiver's bank says.
  gpay: { from: null, to: /^upi reference number$/, own: /^pay(?: again)?$/ },
  // The status is over the amount.
  bhim: { from: /^bhim\b.*\bpayments app$/, to: /^banking name$/, own: /^$/ },
}

/** Google Pay, in some lines: the money has arrived. */
const HAS_ARRIVED = /^receiver['’]?s bank has confirmed deposit of money to .+ bank account$/i

/** All lines of "Receiver’s bank has confirmed deposit of …", when it says that and nothing else. */
function arrivalIn(lines: readonly ImageLine[]): ImageLine[] {
  const first = lines.find(({ text }) => /^receiver/i.test(text))
  const parts: ImageLine[] = []
  for (let line = first; line; line = lineBelow(line, lines)) parts.push(line)
  return HAS_ARRIVED.test(parts.map(({ text }) => text).join(' ')) ? parts : []
}

/**
 * Whether a line around the status is none that a completed payment has in every sample. An app can say in any words that
 * a payment did not go through, so what Rose does not know there makes it unsure. `known` has the lines that were read as
 * the amount, the status, the date and the account. In Google Pay a note of the user is there too, and costs a tap.
 */
export function hasUnknownLine(lines: readonly ImageLine[], app: ScreenshotApp, known: readonly ImageLine[]): boolean {
  if (app === 'unknown') return true
  const { from, to, own } = PARTS[app]
  const start = from ? lines.findIndex((line) => from.test(phraseOf(line))) : lines.indexOf(known[0])
  const end = lines.findIndex((line) => to.test(phraseOf(line)))
  if (start < 0 || end < start) return true
  const arrival = arrivalIn(lines)
  return lines.slice(start + 1, end).some((line) => {
    // An icon can be read as a letter. Two can be a word: "No".
    const isIcon = line.text.length === 1
    return !isIcon && !known.includes(line) && !arrival.includes(line) && !own.test(phraseOf(line))
  })
}
