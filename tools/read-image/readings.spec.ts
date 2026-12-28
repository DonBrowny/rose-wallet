import { readingMark } from '@/dev/read-image-file'
import type { ImageBox, ImageLine, ImageWord, ReadImage } from '@/types/read-image'
import * as fs from 'fs'
import * as path from 'path'
import type { DrawnText, DrawnWord, Place } from '../receipt-images/draw'
import { RECEIPTS, type Receipt } from '../receipt-images/receipts'

// What the Pixel_9 read in the made-up receipts of .maestro/files/screenshots, from `pnpm device:read-image`, against
// what is drawn in them.

jest.mock('@/services/image-reader/image-reader')
jest.mock('expo-file-system', () => ({}))

const FLOW = path.join(__dirname, '../../.maestro/screens/_read-receipts.yaml')

function readingOf({ name }: Receipt): ReadImage {
  return JSON.parse(fs.readFileSync(path.join(__dirname, 'readings', `${name}.json`), 'utf8'))
}

function isInside(inner: ImageBox, outer: ImageBox): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

/**
 * The words that are partly outside their box, with the side and the pixels: most often the first letter of one. #218
 * gives a word a margin for it.
 */
const CUT: Record<string, Record<string, string>> = {
  'rose-test-gpay-person': {
    'To in "To Meenakshi Sundaram"': 'left 12',
    'UPI in "UPI reference number"': 'left 31',
    // Most of these dots are not read at all.
    '••••• in "+91 ••••• •1234"': 'left 66',
  },
  'rose-test-gpay-business': { 'UPI in "UPI"': 'left 27' },
  'rose-test-bhim-person': {
    '- in "BHIM - Bharat\'s Own Payments App"': 'left 15',
    'UPI in "To UPI ID"': 'left 18',
    'ID in "To UPI ID"': 'right 5',
    'Asha in "Payment initiated by A Asha Verma"': 'left 17',
  },
  'rose-test-bhim-shop': { 'UPI in "To UPI ID"': 'left 18', 'UPI in "UPI Help"': 'left 25' },
}

/**
 * What the model reads otherwise than it is drawn. The rupee sign is never read as one: it is left out, or it becomes a
 * digit, so ₹315.00 reads as 7315.00. #218 has to live with these.
 */
const READ_OTHERWISE: Record<string, Record<string, string>> = {
  'rose-test-gpay-person': {
    '₹1,375': '1,375',
    '+91 ••••• •1234': '+91 ee 1234',
    '••••kshi@okaxis on Google Pay': '•okshi@okaxis on Google Pay',
    '••••.demo@okaxis on Google Pay': '••0.demo@okaxis on Google Pay',
  },
  'rose-test-gpay-business': {
    '₹45': '45',
    // With the bell before it.
    'Payment of ₹45 completed': 'O Payment of 245 completed',
    '••••pens@axisbank': '•opens@axisbank',
    '••••.demo@okaxis on Google Pay': '•0.demo@okaxis on Google Pay',
    MADEupWnYhBv5RD: 'MADEupWnYhBV5RD',
  },
  'rose-test-bhim-person': {
    '₹315.00': '7315.00',
    // With the copy icon after it.
    '063517240988': '063517240988 Dl',
    'paytmqr64v85w@p': 'paytmąr64v85w@p',
    screenshot: 'Screenshot',
  },
  'rose-test-bhim-shop': {
    '₹1,248.50': '1,248.50',
    '052630918427': '052630918427 D',
    screenshot: 'Screenshot',
  },
}

function drawnIn({ name }: Receipt): DrawnText[] {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '../receipt-images/drawn', `${name}.json`), 'utf8'))
}

/** A box may be this many pixels short of the ink: the soft edge of a letter. */
const SOFT_EDGE = 4

/** The sides on which ink lies outside the box, with how far: "left 32". */
function outside([x, y, width, height]: Place, box: ImageBox): string {
  const sides = {
    left: box.x - x,
    top: box.y - y,
    right: x + width - (box.x + box.width),
    bottom: y + height - (box.y + box.height),
  }
  return Object.entries(sides)
    .filter(([, pixels]) => pixels > SOFT_EDGE)
    .map(([side, pixels]) => `${side} ${pixels}`)
    .join(', ')
}

/** The word that was read where this one is drawn. */
function readAt({ place: [x, , width] }: DrawnWord, { words }: ImageLine): ImageWord {
  const shared = ({ box }: ImageWord) => Math.min(x + width, box.x + box.width) - Math.max(x, box.x)
  return words.reduce((best, word) => (shared(word) > shared(best) ? word : best))
}

const singleSpaced = (text: string) => text.replace(/\s+/g, ' ')

describe.each(RECEIPTS.map((receipt) => [receipt.name, receipt] as const))('%s', (_, receipt) => {
  const reading = readingOf(receipt)

  it('has the size of the image', () => {
    expect([reading.width, reading.height]).toEqual([receipt.width, receipt.height])
  })

  it('has every line that is drawn', () => {
    const otherwise = READ_OTHERWISE[receipt.name]
    const lines = reading.lines.map(({ text }) => text)
    const drawn = receipt.texts.map(({ text }) => otherwise[text] ?? singleSpaced(text))
    expect(drawn.filter((text) => !lines.includes(text))).toEqual([])
    // And nothing that is not drawn.
    expect(lines.filter((text) => !drawn.includes(text))).toEqual([])
  })

  it('has each line and word where it is, inside the image', () => {
    const whole = { x: 0, y: 0, width: receipt.width, height: receipt.height }
    for (const line of reading.lines) {
      expect(isInside(line.box, whole)).toBe(true)
      expect(line.words.map(({ text }) => text).join(' ')).toBe(line.text)
      for (const word of line.words) {
        expect(isInside(word.box, line.box)).toBe(true)
        expect(word.characters.map(({ text }) => text).join('')).toBe(word.text)
        for (const character of word.characters) expect(isInside(character.box, word.box)).toBe(true)
      }
    }
  })

  it('says how sure the model is of each line, word and character', () => {
    const words = reading.lines.flatMap((line) => line.words)
    for (const { confidence } of [...reading.lines, ...words, ...words.flatMap((word) => word.characters)]) {
      expect(confidence).toBeGreaterThan(0)
      expect(confidence).toBeLessThanOrEqual(1)
    }
  })

  it('has a box around every drawn word, but for the ones named above', () => {
    const cut = receipt.texts.flatMap(({ text }, at) => {
      const spaced = READ_OTHERWISE[receipt.name][text] ?? singleSpaced(text)
      const line = reading.lines.find((one) => one.text === spaced)!
      return drawnIn(receipt)[at].flatMap((word) => {
        const sides = outside(word.place, readAt(word, line).box)
        return sides ? [[`${word.text} in "${text}"`, sides]] : []
      })
    })
    expect(Object.fromEntries(cut)).toEqual(CUT[receipt.name])
  })

  it('has nearly every character where it is drawn', () => {
    const read = reading.lines.flatMap(({ words }) => words)
    // The words that were read as they are drawn: only there does one character stand for the other.
    const pairs = drawnIn(receipt)
      .flat()
      .flatMap(({ text, place, characters }) => {
        const isHere = ({ box }: ImageWord) => Math.abs(box.x - place[0]) < 60 && Math.abs(box.y - place[1]) < 40
        const word = read.find((one) => one.text === text && isHere(one))
        return word ? characters.map((drawn, at) => ({ drawn, box: word.characters[at].box })) : []
      })
    const right = pairs.filter(({ drawn: [x, , width], box }) => {
      const middle = x + width / 2
      return middle >= box.x - 1 && middle <= box.x + box.width + 1
    })
    // The places inside a word are the model's estimate. After a wide or a first letter they can be half a letter off.
    expect(pairs.length).toBeGreaterThan(200)
    expect(right.length / pairs.length).toBeGreaterThan(0.9)
  })

  it('shows at the first character of an amount that a sign was there', () => {
    const amount = receipt.texts.find(({ text }) => text.startsWith('₹'))!.text
    const [word] = reading.lines.find(({ text }) => text === READ_OTHERWISE[receipt.name][amount])!.words
    const [first, ...others] = word.characters
    const widestDigit = Math.max(...others.map(({ box }) => box.width))
    // Read as a digit: the model is hardly sure of it. Left out: the first digit's box has the sign in it too.
    const isDoubtful = (first.confidence ?? 1) < 0.3
    const isTooWide = first.box.width > 1.5 * widestDigit
    expect({ isDoubtful, isTooWide }).toEqual(
      word.text === amount.slice(1) ? { isDoubtful: false, isTooWide: true } : { isDoubtful: true, isTooWide: false }
    )
  })

  it('has the mark that the screen flow waits for', () => {
    const flow = fs.readFileSync(FLOW, 'utf8')
    expect(flow).toContain(`FILE: ${receipt.name}.png, RESULT: read-image-mark, TEXT: '${readingMark(reading)}'`)
  })
})
