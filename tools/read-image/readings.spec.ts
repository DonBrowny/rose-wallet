import { readingMark } from '@/dev/read-image-file'
import type { ImageBox, ReadImage } from '@/types/read-image'
import * as fs from 'fs'
import * as path from 'path'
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
 * What the model reads otherwise than it is drawn. The rupee sign is never read as one: it is left out, or it becomes a
 * digit, so ₹315.00 reads as 7315.00. #218 has to live with these.
 */
const READ_OTHERWISE: Record<string, Record<string, string>> = {
  'rose-test-gpay-person': {
    '₹1,250': '1,250',
    '+91 ••••• •1234': '+91 •oe 1234',
    '••••aram@okaxis on Google Pay': '••earam@okaxis on Google Pay',
    '••••.demo@okaxis on Google Pay': '••0.demo@okaxis on Google Pay',
  },
  'rose-test-gpay-business': {
    '₹45': '45',
    // With the bell before it.
    'Payment of ₹45 completed': 'O Payment of 45 completed',
    'To: SUNRISE CITY BUS LIMITED': 'To: SUNRISE CITTY BUS LIMITED',
    '••••desk@axisbank': '•odesk@axisbank',
    '••••.demo@okaxis on Google Pay': '•0.demo@okaxis on Google Pay',
  },
  'rose-test-bhim-person': {
    '₹315.00': '7315.00',
    'paytmqr52d17k@p': 'paytmąr52d17k@p',
    screenshot: 'Screenshot',
  },
  'rose-test-bhim-shop': { '₹1,248.50': '1,248.50', screenshot: 'Screenshot' },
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
      for (const word of line.words) expect(isInside(word.box, line.box)).toBe(true)
    }
  })

  it('has the mark that the screen flow waits for', () => {
    const flow = fs.readFileSync(FLOW, 'utf8')
    expect(flow).toContain(`FILE: ${receipt.name}.png, RESULT: read-image-mark, TEXT: '${readingMark(reading)}'`)
  })
})
