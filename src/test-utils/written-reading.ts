import type { ImageBox, ImageCharacter, ImageLine, ReadImage } from '@/types/read-image'

/**
 * How the reader gives a rupee sign: left out, with its place in the box of the first digit; as another character; or
 * gone with its place. "₹" is one that is read, which it never is today.
 */
export type SignAs = 'left out' | 'gone' | { character: string; confidence?: number }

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

/** For its height, about as wide as both apps write it. */
function widthOf(character: string): number {
  if (/[.,:]/.test(character)) return 0.38
  if (character === '1') return 0.57
  return character === '₹' ? 0.66 : 0.74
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

function higher(line: ImageLine, times: number): ImageLine {
  const grow = <T extends { box: ImageBox }>(part: T): T => ({
    ...part,
    box: { ...part.box, height: Math.round(part.box.height * times) },
  })
  const words = line.words.map((word) => ({ ...grow(word), characters: word.characters.map(grow) }))
  return { ...grow(line), words }
}

/** An amount in large digits, written "₹1,250" and in the middle, as the reader would give it. */
export function writtenAmount(amount: string, sign: SignAs, line: Omit<WrittenLine, 'text'>): ImageLine {
  // A comma reaches below the digits.
  const { height = 110 } = line
  const whole = higher(writtenLine({ ...line, height, text: `₹${amount}` }), amount.includes(',') ? 1.13 : 1)
  const [first, ...rest] = whole.words[0].characters
  if (typeof sign === 'object') {
    const { character, confidence } = sign
    const { confidence: _, ...place } = first
    const read = { ...place, text: character, ...(confidence === undefined ? {} : { confidence }) }
    return asOneWord(whole, [read, ...rest])
  }
  if (sign === 'gone') return asOneWord(whole, rest)
  const [digit, ...others] = rest
  const box = { ...digit.box, x: first.box.x, width: digit.box.x + digit.box.width - first.box.x }
  return asOneWord(whole, [{ ...digit, box }, ...others])
}

/** A line of one word with these characters. */
export function asOneWord(line: ImageLine, characters: ImageCharacter[]): ImageLine {
  const { x } = characters[0].box
  const last = characters[characters.length - 1].box
  const box = { ...line.box, x, width: last.x + last.width - x }
  const text = characters.map((character) => character.text).join('')
  return { ...line, text, box, words: [{ ...line.words[0], text, box, characters }] }
}

export function writtenReading(lines: readonly (WrittenLine | ImageLine)[], height = 2500): ReadImage {
  const read = lines.map((line) => ('words' in line ? line : writtenLine(line)))
  return { width: IMAGE_WIDTH, height, lines: read.sort((a, b) => a.box.y - b.box.y) }
}
