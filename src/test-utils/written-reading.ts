import type { ImageBox, ImageCharacter, ImageLine, ReadImage } from '@/types/read-image'

/**
 * How the reader gives a rupee sign: left out, with its place in the box of the first digit; as another character; or
 * gone with its place. "₹" is one that is read, which it never is today.
 */
export type SignAs = 'left out' | 'gone' | { character: string; confidence?: number }

export type DrawnApp = 'gpay' | 'bhim'

export interface WrittenLine {
  text: string
  y: number
  /** The left edge. In the middle of the image without it. */
  x?: number
  height?: number
  /** Null when the model does not say. */
  confidence?: number | null
}

export const IMAGE_WIDTH = 1080

/** For its height, about as wide as text is. */
function widthOf(character: string): number {
  return /[.,:]/.test(character) ? 0.35 : 0.7
}

/** A line as the reader would give it, for what no real sample shows. Its places are only about right. */
export function writtenLine({ text, y, x, height = 34, confidence = 0.9 }: WrittenLine): ImageLine {
  const how = confidence === null ? {} : { confidence }
  const wide = [...text].reduce((sum, character) => sum + widthOf(character) * height, 0)
  const start = x ?? Math.round((IMAGE_WIDTH - wide) / 2)
  let at = start
  const words = text.split(' ').map((word) => {
    const left = at
    const characters = [...word].map((character): ImageCharacter => {
      const width = widthOf(character) * height
      const box = { x: Math.round(at), y, width: Math.round(width), height }
      at += width
      return { text: character, box, ...how }
    })
    const box = { x: Math.round(left), y, width: Math.round(at - left), height }
    at += widthOf(' ') * height
    return { text: word, box, characters, ...how }
  })
  const last = words[words.length - 1].box
  return { text, box: { x: start, y, width: last.x + last.width - start, height }, words, ...how }
}

/**
 * The ink of each character in the large amount of the two apps, in pixels, and the room between two of them. Measured
 * apart from the widths of amount-shape.ts, which the rule goes by. `comma` is how much higher one makes the box.
 */
export const DRAWN = {
  gpay: {
    height: 111,
    comma: 1.117,
    room: 12,
    ink: {
      '₹': 49,
      '0': 83,
      '1': 44,
      '2': 67,
      '3': 71,
      '4': 78,
      '5': 71,
      '6': 75,
      '7': 67,
      '8': 71,
      '9': 75,
      ',': 20,
      '.': 20,
    },
  },
  bhim: {
    height: 92,
    comma: 1.14,
    room: 11,
    ink: {
      '₹': 60,
      '0': 69,
      '1': 38,
      '2': 62,
      '3': 56,
      '4': 69,
      '5': 59,
      '6': 63,
      '7': 55,
      '8': 62,
      '9': 62,
      ',': 14,
      '.': 14,
    },
  },
} as const

const inkOf = (app: DrawnApp, character: string) => (DRAWN[app].ink as Record<string, number>)[character]

export interface AmountPlace {
  y: number
  confidence?: number | null
  /** How much higher a comma makes the box, in place of what was measured. */
  comma?: number
  /** Makes the ink of a character wider, in pixels: the digits of the app may differ from what was measured. */
  wider?: (character: string) => number
}

/** "₹1,250" as the app draws it, large and in the middle, and as the reader would give it. */
export function writtenAmount(app: DrawnApp, amount: string, sign: SignAs, place: AmountPlace): ImageLine {
  const { y, confidence = 0.9, comma = DRAWN[app].comma, wider = () => 0 } = place
  const { room } = DRAWN[app]
  const height = Math.round(DRAWN[app].height * (amount.includes(',') ? comma : 1))
  const ink = (character: string) => inkOf(app, character) + wider(character)
  const how = confidence === null ? {} : { confidence }
  const drawn = [...`₹${amount}`]
  const width = drawn.reduce((sum, character) => sum + ink(character) + room, -room)
  let x = Math.round((IMAGE_WIDTH - width) / 2)
  const [first, ...rest] = drawn.map((character): ImageCharacter => {
    const box = { x, y, width: ink(character), height }
    x += box.width + room
    return { text: character, box, ...how }
  })

  if (typeof sign === 'object') {
    const read = {
      text: sign.character,
      box: first.box,
      ...(sign.confidence !== undefined && { confidence: sign.confidence }),
    }
    return lineOf([read, ...rest])
  }
  if (sign === 'gone') return lineOf(rest)
  return lineOf(withLooseBoxes([{ ...rest[0], box: across(first.box, rest[0].box) }, ...rest.slice(1)]))
}

/** How far the first box reaches into the next character where the sign was left out. */
const LOOSE = 18

/** The places inside a word are an estimate: with the sign left out, the last box has only the end of its digit. */
function withLooseBoxes(characters: ImageCharacter[]): ImageCharacter[] {
  if (characters.length === 1) return characters
  return characters.map((character, i) => {
    const { x, width } = character.box
    if (i === 0) return { ...character, box: { ...character.box, width: width + LOOSE } }
    const cut = i === characters.length - 1 ? Math.round(width / 2) : Math.min(LOOSE, width - 4)
    return { ...character, box: { ...character.box, x: x + cut, width: width - cut } }
  })
}

/** The box from the start of one to the end of the other. */
export function across(from: ImageBox, to: ImageBox): ImageBox {
  return { ...from, width: to.x + to.width - from.x }
}

/** A line of one word with these characters. */
export function lineOf(characters: ImageCharacter[]): ImageLine {
  const box = across(characters[0].box, characters[characters.length - 1].box)
  const text = characters.map((character) => character.text).join('')
  return { text, box, words: [{ text, box, characters }] }
}

export function writtenReading(lines: readonly (WrittenLine | ImageLine)[], height = 2500): ReadImage {
  const read = lines.map((line) => ('words' in line ? line : writtenLine(line)))
  return { width: IMAGE_WIDTH, height, lines: read.sort((a, b) => a.box.y - b.box.y) }
}
