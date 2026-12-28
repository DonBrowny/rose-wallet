import type { ImageBox, ImageLine, ImageWord, ReadImage } from '../../src/types/read-image'
import { amountShapeOf, type AmountShape } from '../../src/utils/screenshot/amount-shape'

/**
 * What to write in place of what a real receipt says. It names real values, so it stays outside the repository: only
 * the masked reading may enter it.
 */
export interface MaskList {
  /** Lines without a value, as they were read: the labels and buttons of the app. */
  keep: string[]
  /** Words of the app inside a line that has a value: "Payment", "completed". */
  words: string[]
  /** Each other line as it was read, with its made-up one. */
  lines: Record<string, string>
}

const KINDS = [/\p{Lu}/u, /\p{Ll}/u, /\d/]

/** The same length and the same kinds of characters in the same places. Anything but a letter or a digit is the same. */
function hasShapeOf(made: string, real: string): boolean {
  const one = [...made]
  const other = [...real]
  if (one.length !== other.length) return false
  return other.every((character, at) => {
    const kind = KINDS.find((each) => each.test(character))
    return kind ? kind.test(one[at]) : one[at] === character
  })
}

/** The letters and digits that stayed where they were, three or more in a row, without the words of the app. */
function leftOver(made: string, real: string, words: readonly string[]): string[] {
  const own = new Set(words.flatMap((word) => word.match(/[\p{L}\d]+/gu) ?? []))
  const runs: string[] = []
  let run = ''
  const end = () => {
    if (run.length >= 3 && !own.has(run)) runs.push(run)
    run = ''
  }
  ;[...real].forEach((character, at) => {
    if (/[\p{L}\d]/u.test(character) && [...made][at] === character) run += character
    else end()
  })
  end()
  return runs
}

/** How much wider the digits of an app make this character than the one before it. */
function widerBy(made: string, real: string, height: number, { digits }: AmountShape): number {
  return Math.round(((digits[Number(made)] ?? 0) - (digits[Number(real)] ?? 0)) * height)
}

/** The word with other characters. A digit gets the width that the made-up one has, and what follows it moves. */
function writeWord(word: ImageWord, made: string[], x: number, shape: AmountShape): ImageWord {
  const height = word.box.height / (made.includes(',') ? shape.withComma : 1)
  let moved = x - word.box.x
  const characters = word.characters.map((character, i) => {
    const wider = /\d/.test(made[i]) ? widerBy(made[i], character.text, height, shape) : 0
    const box = { ...character.box, x: character.box.x + moved, width: Math.max(2, character.box.width + wider) }
    moved += box.width - character.box.width
    return { ...character, text: made[i], box }
  })
  const width = word.box.width + moved - (x - word.box.x)
  return { ...word, text: made.join(''), box: { ...word.box, x, width }, characters }
}

/** A large number stands in the middle of its receipt, and stays there. */
const LARGE = 85

function writeInto(line: ImageLine, text: string, shape: AmountShape): ImageLine {
  const made = [...text]
  let at = 0
  let moved = 0
  const words = line.words.map((word) => {
    const start = at
    const length = [...word.text].length
    // One space between two words.
    at += length + 1
    if (word.characters.length > 0 && word.characters.length !== length) throw new Error('A word lacks characters.')
    const written = writeWord(word, made.slice(start, start + length), word.box.x + moved, shape)
    moved += written.box.width - word.box.width
    return written
  })
  if (words.map((word) => word.text).join(' ') !== text) throw new Error('A line is not its words with single spaces.')
  const written = { ...line, text, words, box: { ...line.box, width: line.box.width + moved } }
  return line.box.height > LARGE ? movedBy(written, -Math.round(moved / 2)) : written
}

function movedBy(line: ImageLine, across: number): ImageLine {
  const move = <T extends { box: ImageBox }>(part: T): T => ({ ...part, box: { ...part.box, x: part.box.x + across } })
  return { ...move(line), words: line.words.map((word) => ({ ...move(word), characters: word.characters.map(move) })) }
}

/**
 * The reading of a real receipt with made-up values. How sure the model is, and what it read wrong, stay as they are. So
 * do the boxes, but for those of digits: a digit of an app has a width of its own, so each gets that of the made-up one. It throws when a line is not in the list, when a made-up line has another shape, or
 * when a part of a real value stayed. An error names a line by its number only.
 */
export function maskReading(reading: ReadImage, { keep, words, lines }: MaskList): ReadImage {
  const app = reading.lines.some(({ text }) => text === 'Google Pay') ? 'gpay' : 'bhim'
  const shape = amountShapeOf(app)!
  return {
    ...reading,
    lines: reading.lines.map((line, i) => {
      if (keep.includes(line.text)) return line
      const made = lines[line.text]
      if (made === undefined) throw new Error(`Line ${i + 1} is not in the list.`)
      if (!hasShapeOf(made, line.text)) throw new Error(`The made-up line ${i + 1} has another shape.`)
      if (leftOver(made, line.text, words).length > 0) throw new Error(`A part of line ${i + 1} stayed as it is.`)
      return writeInto(line, made, shape)
    }),
  }
}
