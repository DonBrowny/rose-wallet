import { across, writtenAmount } from '../../src/test-utils/written-reading'
import type { ImageBox, ImageCharacter, ImageLine, ImageWord, ReadImage } from '../../src/types/read-image'

/** What to write in place of a line that has a value. */
export interface MaskedLine {
  /** The whole line, with the app's own words where they are. */
  text: string
  /** Of the value, in pixels. */
  height?: number
  /** It stands in the middle of the image. Then its label moves with it: where a label is would tell how long the value was. */
  centred?: boolean
  /** The large amount, or one in a sentence: what the reader made of its rupee sign. */
  sign?: 'left out' | 'digit'
}

/**
 * What to write in place of what a real receipt says. It names real values, so it stays outside the repository: only
 * the masked reading may enter it.
 */
export interface MaskList {
  /** Lines without a value, as they were read: the labels and buttons of the app. */
  keep: string[]
  /** The app's own words at the start or the end of a line that has a value: "Payment", "completed". */
  words: string[]
  /** Each other line as it was read, with its made-up one. */
  lines: Record<string, MaskedLine>
}

/**
 * The words of the two apps' own labels, also as the reader sometimes gives them. Only these may stay, so that a value
 * put under `keep` or `words` by mistake is noticed. Add one only when it is the app's, and no name or bank.
 */
const APP_WORDS = new Set(
  (
    "bhim bhimi bharat bharat's own payments app paid banking name transaction id date time to from on by upi ufi lpd " +
    "remarks remark no debited account process details payment initiated transferred received receiver's bank has " +
    'confirmed deposit of money hide split this expense share screenshot help powered interface for unified paynments ' +
    'pay again completed failed pending processing reference number google'
  ).split(' ')
)

/** A single letter is an icon. */
function isOfApp(text: string): boolean {
  const words = text
    .toLowerCase()
    .replace(/’/g, "'")
    .match(/[\p{L}\d']+/gu)
  return (words ?? []).every((word) => APP_WORDS.has(word) || /^\p{L}$/u.test(word))
}

const VALUE_HEIGHT = 30
/** A line as high as this is the large amount. */
const LARGE = 85
/** The first letter of a value moves its line by some pixels. So a line starts at the nearest column of the two layouts. */
const COLUMNS = [107, 118, 201, 213, 241, 276, 576]
const ROWS = 5

/** In parts of the height of a capital: a plain model of a font, from no receipt. */
const NARROW = 0.38
const PLAIN = 0.72
const WIDE = 1.02
const SPACE = 0.36
const ROOM = 0.08

function widthOf(character: string): number {
  if (/[iljtfrI1.,:;'’()|\\-]/.test(character)) return NARROW
  return /[mwMW@]/.test(character) ? WIDE : PLAIN
}

/** Made up, and the same in each run. */
const CONFIDENCES = [0.93, 0.88, 0.91, 0.84, 0.95, 0.79, 0.9, 0.86, 0.92, 0.82, 0.87]
/** What the rules of src/utils/screenshot go by. */
const SIGN_AS_DIGIT = 0.15
const LETTER_O_FOR_ZERO = 0.3
const LAST_OF_PAISE = 0.4

const rowOf = (y: number) => Math.round(y / ROWS) * ROWS
const columnOf = (x: number) =>
  COLUMNS.reduce((best, column) => (Math.abs(column - x) < Math.abs(best - x) ? column : best))

function covering(boxes: ImageBox[]): ImageBox {
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.width))
  const bottom = Math.max(...boxes.map((box) => box.y + box.height))
  return { x, y, width: right - x, height: bottom - y }
}

function middle(characters: ImageCharacter[]): number {
  const sum = characters.reduce((total, { confidence = 0 }) => total + confidence, 0)
  return Math.round((sum / characters.length) * 1000) / 1000
}

/** How sure the model is of each character, made up but for what the rules go by. */
function withConfidences(word: ImageWord, first: number, sign?: MaskedLine['sign']): ImageWord {
  const isNumber = /\d/.test(word.text)
  const characters = word.characters.map((character, i) => {
    const isLastOfPaise = /\.\d\d$/.test(word.text) && i === word.characters.length - 1
    let confidence = CONFIDENCES[(first + i) % CONFIDENCES.length]
    if (sign === 'digit' && isNumber && i === 0) confidence = SIGN_AS_DIGIT
    else if (isNumber && /[Oo]/.test(character.text)) confidence = LETTER_O_FOR_ZERO
    else if (isLastOfPaise) confidence = LAST_OF_PAISE
    return { ...character, confidence }
  })
  return { ...word, characters, confidence: middle(characters) }
}

/** A word of a value, laid out from its text alone. */
function laidOut(text: string, x: number, y: number, height: number): ImageWord {
  let at = x
  const characters = [...text].map((character): ImageCharacter => {
    const width = Math.round(widthOf(character) * height)
    const box = { x: at, y, width, height }
    at += width + Math.round(ROOM * height)
    return { text: character, box }
  })
  return { text, characters, box: across(characters[0].box, characters[characters.length - 1].box) }
}

function movedTo(word: ImageWord, x: number): ImageWord {
  const by = x - word.box.x
  const move = (box: ImageBox) => ({ ...box, x: box.x + by })
  const characters = word.characters.map((character) => ({ ...character, box: move(character.box) }))
  return { ...word, box: move(word.box), characters }
}

/** How many words from here on are the app's own, and the same in both. */
function sharedWords(made: string[], real: string[], own: ReadonlySet<string>): number {
  const end = made.findIndex((word, i) => word !== real[i] || !own.has(word))
  return end < 0 ? made.length : end
}

function lineOf(words: ImageWord[]): ImageLine {
  const characters = words.flatMap((word) => word.characters)
  const text = words.map((word) => word.text).join(' ')
  return { text, words, box: covering(words.map((word) => word.box)), confidence: middle(characters) }
}

/**
 * The line with a made-up value. The app's own words keep their sizes and what the reader said of them. Nothing of the
 * value stays: its boxes come from its new text.
 */
function masked(line: ImageLine, made: MaskedLine, own: ReadonlySet<string>, image: ReadImage): ImageLine {
  const { text, height = VALUE_HEIGHT, centred = false, sign } = made
  const y = rowOf(line.box.y)
  if (line.box.height > LARGE) {
    const app = image.lines.some((each) => each.text === 'Google Pay') ? 'gpay' : 'bhim'
    const drawn =
      sign === 'digit'
        ? writtenAmount(app, text.slice(1), { character: text[0] }, { y })
        : writtenAmount(app, text, 'left out', { y })
    return lineOf(drawn.words.map((word) => withConfidences(word, 0, sign)))
  }

  const texts = text.split(' ')
  const before = sharedWords(
    texts,
    line.words.map((word) => word.text),
    own
  )
  const after = sharedWords(
    [...texts.slice(before)].reverse(),
    line.words
      .slice(before)
      .map((word) => word.text)
      .reverse(),
    own
  )
  const space = Math.round(SPACE * height)
  const words: ImageWord[] = line.words.slice(0, before)
  const next = () => {
    const last = words[words.length - 1]
    return last ? last.box.x + last.box.width + space : columnOf(line.box.x)
  }
  texts.slice(before, texts.length - after).forEach((word, i) => {
    words.push(withConfidences(laidOut(word, next(), y, height), y + i * 3, sign))
  })
  for (const word of line.words.slice(line.words.length - after, line.words.length)) words.push(movedTo(word, next()))

  const written = lineOf(words)
  if (!centred) return written
  const by = Math.round((image.width - written.box.width) / 2) - written.box.x
  return lineOf(words.map((word) => movedTo(word, word.box.x + by)))
}

/** Three letters or digits of a value in a row that are in the made-up line too, wherever. The app's own words may be. */
function hasPartOf(made: string, real: string, own: ReadonlySet<string>): boolean {
  const values = real.split(' ').filter((word) => !own.has(word))
  const parts = values.flatMap((word) => word.toLowerCase().match(/[\p{L}\d]+/gu) ?? [])
  const text = made
    .split(' ')
    .filter((word) => !own.has(word))
    .join(' ')
    .toLowerCase()
  // The dots and crosses of a masked number are the app's.
  const isOfValue = (run: string) => run.length === 3 && !/^(?:xxx|ooo)$/.test(run)
  return parts.some((part) =>
    [...part].some((_, i) => isOfValue(part.slice(i, i + 3)) && text.includes(part.slice(i, i + 3)))
  )
}

/** Whether the widths of a word come from its letters alone, as laidOut() gives them. */
function isLaidOut({ characters }: ImageWord): boolean {
  return characters.every(({ text, box }) => box.width === Math.round(widthOf(text) * box.height))
}

/** To a pixel, at the same height: a copy that was only made larger or smaller is one too. */
function isAsWide(one: ImageBox, other: ImageBox): boolean {
  return Math.abs((one.width * other.height) / one.height - other.width) <= 1
}

/**
 * Whether the boxes or the confidences of a word are those of the word that was read, all or most of them. Of a word that
 * is not the app's own, nothing that was measured may stay.
 */
export function isCopyOf(made: ImageWord, real: ImageWord): boolean {
  const pairs = made.characters.flatMap((character, i) => (real.characters[i] ? [[character, real.characters[i]]] : []))
  if (pairs.length < 3) return made.box.x === real.box.x && made.box.width === real.box.width
  const share = (isSame: (one: ImageCharacter, other: ImageCharacter) => boolean) =>
    pairs.filter(([one, other]) => isSame(one, other)).length / pairs.length
  return (
    (!isLaidOut(made) && share((one, other) => isAsWide(one.box, other.box)) > 0.6) ||
    share((one, other) => one.confidence === other.confidence) > 0.6
  )
}

/** Throws when a value kept its boxes. Each made-up word is compared with each word of the value that was there. */
export function checkLaidOutAgain(made: ImageLine, real: ImageLine, words: readonly string[]): void {
  const own = new Set(words)
  const [ours, theirs] = [made, real].map((line) => line.words.filter((word) => !own.has(word.text)))
  if (ours.some((one) => theirs.some((other) => isCopyOf(one, other)))) throw new Error('A value kept its boxes.')
}

/**
 * The reading of a real receipt with its values replaced and their boxes laid out again. What is the app's own stays as
 * the reader gave it. It throws when a line is not in the list, when one that is to stay has a word that no label of the
 * apps has, or when anything of a value would stay. An error names a line by its number only.
 */
export function maskReading(reading: ReadImage, { keep, words, lines }: MaskList): ReadImage {
  const own = new Set(words)
  const notOfApp = words.findIndex((word) => !isOfApp(word))
  if (notOfApp >= 0) throw new Error(`Word ${notOfApp + 1} of the list is not the app’s own.`)
  return {
    ...reading,
    lines: reading.lines.map((line, i) => {
      if (keep.includes(line.text)) {
        if (!isOfApp(line.text)) throw new Error(`Line ${i + 1} is to stay, and has a word that is not the app’s own.`)
        return line
      }
      const made = lines[line.text]
      if (made === undefined) throw new Error(`Line ${i + 1} is not in the list.`)
      if (hasPartOf(made.text, line.text, own)) throw new Error(`A part of line ${i + 1} stayed as it is.`)
      const written = masked(line, made, own, reading)
      if (written.text !== made.text) throw new Error(`The made-up line ${i + 1} is not its words with single spaces.`)
      checkLaidOutAgain(written, line, words)
      return written
    }),
  }
}
