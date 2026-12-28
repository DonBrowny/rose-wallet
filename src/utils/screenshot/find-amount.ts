import type { ImageLine, ReadImage } from '@/types/read-image'
import { readDigits, type ReadAmount } from './read-digits'
import { wholeLine, wordsFrom, type ReceiptText } from './receipt-text'

export interface FoundAmount extends ReadAmount {
  /** The words of the amount, with its sign. */
  text: ReceiptText
}

/**
 * How much higher than most lines a number has to be, to be the amount without a sign to say so. In both apps it is
 * three times as high. The phone's clock and battery, the reference and the account's digits are as high as the rest.
 */
const TALL = 1.5

/**
 * Of the width of the image. Both apps write the amount in the middle, with its sign. Half a digit beside it, and the
 * sign or the last digit was left out with its place.
 */
const OFF_THE_MIDDLE = 0.015

/** "Payment of ₹45 completed", which Google Pay writes under some payments. */
const REPEATED = /^(\S\s+)?payment of\s+/i

/** An amount with its sign inside a line, and what tells that it is another one than the payment's. */
const IN_A_LINE = /(?:₹|\brs\.?|\binr)\s?\d/i
const ANOTHER_AMOUNT = /\b(pay|balance|cashback|rewards?|limit|fee|charges?|save|won|win|due|off|split|request)\b/i

function isInTheMiddle({ box }: ImageLine, width: number): boolean {
  return Math.abs(box.x + box.width / 2 - width / 2) <= OFF_THE_MIDDLE * width
}

function middleHeight(lines: readonly ImageLine[]): number {
  const heights = lines.map(({ box }) => box.height).sort((a, b) => a - b)
  return heights[Math.floor(heights.length / 2)] ?? 0
}

/** Only these words of a line, as a line of its own. */
function asLine({ words }: ReceiptText, count: number): ImageLine {
  const taken = words.slice(0, count)
  const [first] = taken
  const last = taken[taken.length - 1]
  const box = { ...first.box, width: last.box.x + last.box.width - first.box.x }
  return { text: taken.map((word) => word.text).join(' '), box, words: taken }
}

/** The amount at the start of some words: its sign can be a word of its own. */
function amountAtStart(text: ReceiptText): FoundAmount | null {
  if (text.words.length === 0) return null
  for (const count of [1, 2].filter((each) => each <= text.words.length)) {
    const line = asLine(text, count)
    const read = readDigits(line)
    if (read) return { ...read, text: { ...wholeLine(line), lines: text.lines } }
  }
  return null
}

function repeatedAmount(lines: readonly ImageLine[]): FoundAmount | null {
  for (const line of lines) {
    const match = line.text.match(REPEATED)
    const found = match && amountAtStart(wordsFrom(line, match[0].length))
    if (found) return found
  }
  return null
}

function amountInALine(line: ImageLine): FoundAmount | null {
  const at = line.text.search(IN_A_LINE)
  return at < 0 || ANOTHER_AMOUNT.test(line.text) ? null : amountAtStart(wordsFrom(line, at))
}

/**
 * The amount of the payment: the highest line that holds an amount and nothing else, when it stands out or has its
 * sign. It is certain only in the middle of the image. Where the receipt says the amount once more, the two have to agree, or it is not certain. Without such a line, an
 * amount inside a sentence is a guess.
 */
export function findAmount({ lines, width }: ReadImage): FoundAmount | null {
  const high = TALL * middleHeight(lines)
  const alone = lines
    .filter((line) => line.box.height >= high || /^(₹|rs\b|inr\b)/i.test(line.text))
    .flatMap((line) => {
      const read = readDigits(line)
      return read ? [{ ...read, text: wholeLine(line) }] : []
    })
    .sort((a, b) => b.text.lines[0].box.height - a.text.lines[0].box.height)

  const repeated = repeatedAmount(lines)
  const [amount] = alone
  if (amount) {
    const isAgreed = [...alone, ...(repeated ? [repeated] : [])].every(({ value }) => value === amount.value)
    return { ...amount, isCertain: amount.isCertain && isAgreed && isInTheMiddle(amount.text.lines[0], width) }
  }
  const guess = repeated ?? lines.map(amountInALine).find((found) => found !== null)
  return guess ? { ...guess, isCertain: false } : null
}
