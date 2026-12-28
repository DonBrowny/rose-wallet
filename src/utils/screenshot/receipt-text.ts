import type { ImageBox, ImageCharacter, ImageLine, ImageWord } from '@/types/read-image'

/** Some words of the receipt, in one or more lines. */
export interface ReceiptText {
  text: string
  lines: ImageLine[]
  words: ImageWord[]
}

/**
 * Below this the model does not know what a character is. In the eight receipts read so far, a rupee sign that was read
 * as a digit has 0.09 to 0.24. A true digit has 0.66 and more, but for the last paise of an amount, with 0.38 and up,
 * and a zero that is taken for the letter O.
 */
const LEAST_CONFIDENCE = 0.5

/** Whether the model hardly knows what it read. Without a confidence it does not say, and that is no doubt. */
export function isDoubtful({ confidence }: Pick<ImageCharacter, 'confidence'>): boolean {
  return confidence !== undefined && confidence < LEAST_CONFIDENCE
}

/** The labels of a receipt. A value ends where the next one starts. */
const LABELS =
  /^(banking name|(upi |google )?transaction id|upi (reference|ref|txn)\b|utr\b|rrn\b|date\b.*\btime$|(to|from) upi id|remarks?$|(debited|credited) (account|from|to)|process details|payment (initiated|transferred|received) |(to|from):|paid (to|by)\b|received from\b|hide details|powered by|google pay$|amount\b)/i

/** Of the height of the higher line: more than this between two lines, and the lower one is something else. */
const LARGEST_GAP = 1.8

const bottom = ({ y, height }: ImageBox) => y + height
const right = ({ x, width }: ImageBox) => x + width

const areInOneColumn = (a: ImageBox, b: ImageBox) => a.x < right(b) && b.x < right(a)

function areInOneRow(a: ImageBox, b: ImageBox): boolean {
  const shared = Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y)
  return shared > 0.5 * Math.min(a.height, b.height)
}

/**
 * The line without what an icon left before or after it, in small letters: "a Paid" is "paid". Only for comparing with
 * the words of an app: a name keeps its initials.
 */
export function phraseOf({ text }: Pick<ImageLine, 'text'>): string {
  return text
    .toLowerCase()
    .replace(/^(\S\s+)+/, '')
    .replace(/(\s+\S)+$/, '')
    .replace(/[\s.!,:]+$/, '')
}

/** A zero that was read as the letter O, beside a digit or before the colon of a time, is a zero again. */
export function withZeros(text: string): string {
  return text
    .replace(/[\dOo]*\d[\dOo]*(?=(?:st|nd|rd|th)\b|[^A-Za-z]|$)/g, (digits) => digits.replace(/[Oo]/g, '0'))
    .replace(/\b[Oo]{1,2}(?=:)/g, (zeros) => '0'.repeat(zeros.length))
}

export function textOf(parts: readonly { line: ImageLine; words: ImageWord[] }[]): ReceiptText {
  const words = parts.flatMap((part) => part.words)
  return { text: words.map((word) => word.text).join(' '), lines: parts.map((part) => part.line), words }
}

export const wholeLine = (line: ImageLine): ReceiptText => textOf([{ line, words: line.words }])

/** The words of a line that start at this character of its text or after it. */
export function wordsFrom(line: ImageLine, start: number): ReceiptText {
  let at = 0
  const words = line.words.filter((word) => {
    const isAfter = at >= start
    at += word.text.length + 1
    return isAfter
  })
  return textOf([{ line, words }])
}

/** The next line under this one in its column, when it is close enough to belong to it. */
export function lineBelow(line: ImageLine, lines: readonly ImageLine[]): ImageLine | undefined {
  const [next] = lines
    .filter(({ box }) => box.y >= bottom(line.box) - 0.3 * line.box.height && areInOneColumn(box, line.box))
    .sort((a, b) => a.box.y - b.box.y)
  if (!next) return undefined
  const gap = next.box.y - bottom(line.box)
  return gap <= LARGEST_GAP * Math.max(line.box.height, next.box.height) ? next : undefined
}

/**
 * What stands at a label: after it in its line, else under it, else at the right of it. Each place that has something is
 * one answer, because apps differ: the caller takes the first that is a value of the kind it looks for.
 */
export function valuesAt(label: RegExp, lines: readonly ImageLine[]): ReceiptText[] {
  return lines.flatMap((line) => {
    const match = line.text.match(label)
    if (!match) return []
    const after = wordsFrom(line, match[0].length)

    const under: ImageLine[] = []
    for (let next = lineBelow(line, lines); next && !LABELS.test(next.text); next = lineBelow(next, lines)) {
      under.push(next)
    }
    const beside = lines.filter(
      (other) =>
        other !== line && other.box.x >= right(line.box) && areInOneRow(other.box, line.box) && !LABELS.test(other.text)
    )
    return [after, textOf(under.map((each) => ({ line: each, words: each.words }))), ...beside.map(wholeLine)].filter(
      ({ words }) => words.length > 0
    )
  })
}
