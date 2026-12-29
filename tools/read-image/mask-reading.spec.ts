import { readFileSync } from 'fs'
import { writtenAmount, writtenLine, writtenReading } from '@/test-utils/written-reading'
import type { ImageBox, ImageLine, ReadImage } from '@/types/read-image'
import { findAmount } from '@/utils/screenshot/find-amount'
import { checkLaidOutAgain, maskReading, type MaskedLine, type MaskList } from './mask-reading'

const NAME = 'Payment to Asha Verma completed'

const READING = writtenReading([
  { text: 'UPI reference number', y: 100, x: 100 },
  { text: 'O12345678901', y: 160, x: 103, confidence: 0.63 },
  { text: NAME, y: 300, x: 100, confidence: 0.63 },
  { text: 'To Asha Verma', y: 400, confidence: 0.63 },
])

const LIST: MaskList = {
  keep: ['UPI reference number'],
  words: ['Payment', 'to', 'To', 'completed'],
  lines: {
    O12345678901: { text: '9O8765' },
    [NAME]: { text: 'Payment to Ravindran completed' },
    'To Asha Verma': { text: 'To Ravindran', centred: true },
  },
}

const withLine = (made: MaskedLine): MaskList => ({ ...LIST, lines: { ...LIST.lines, [NAME]: made } })

describe('maskReading', () => {
  const [label, number, sentence, heading] = maskReading(READING, LIST).lines

  it('leaves the app’s own lines as they were read', () => {
    expect(label).toBe(READING.lines[0])
  })

  it('replaces a value, also by one of another length', () => {
    expect([number, sentence, heading].map((line) => line.text)).toEqual([
      '9O8765',
      'Payment to Ravindran completed',
      'To Ravindran',
    ])
    for (const line of [number, sentence, heading]) {
      expect(line.words.map((word) => word.text).join(' ')).toBe(line.text)
      for (const word of line.words) expect(word.characters.map((each) => each.text).join('')).toBe(word.text)
    }
  })

  it('lays the value out from its text alone: another value of any length gives the same boxes', () => {
    const other = writtenReading([
      { text: 'UPI reference number', y: 100, x: 100 },
      { text: '777', y: 162, x: 111, confidence: 0.98, height: 27 },
      { text: 'Payment to Bo completed', y: 300, x: 100, confidence: 0.98 },
      { text: 'To Bo', y: 400, confidence: 0.98 },
    ])
    const { lines } = LIST
    const again = maskReading(other, {
      ...LIST,
      lines: {
        '777': lines.O12345678901,
        'Payment to Bo completed': lines[NAME],
        'To Bo': lines['To Asha Verma'],
      },
    })
    expect(again.lines[1]).toEqual(number)
    const value = (line: ImageLine) => line.words.filter((word) => word.text === 'Ravindran')
    expect(value(again.lines[2])).toEqual(value(sentence))
    // The label moves with it, and so do the words after it.
    const places = (line: ImageLine) => line.words.map(({ box }) => box.x)
    expect(places(again.lines[2])).toEqual(places(sentence))
    expect(places(again.lines[3])).toEqual(places(heading))
  })

  it('keeps the size of the app’s own words in a line with a value, and what the reader said of them', () => {
    const [payment, to, , completed] = sentence.words
    const real = READING.lines[2].words
    expect([payment, to]).toEqual(real.slice(0, 2))
    expect(completed.box.width).toBe(real[real.length - 1].box.width)
    expect(completed.confidence).toBe(0.63)
    expect(completed.box.x).toBeGreaterThan(sentence.words[2].box.x + sentence.words[2].box.width)
  })

  it('makes the confidences up, with a low one for a letter O in a number', () => {
    const confidences = number.words[0].characters.map((each) => each.confidence)
    expect(confidences).not.toContain(0.63)
    expect(confidences[1]).toBeLessThan(0.5)
    expect(confidences.filter((_, i) => i !== 1).every((each) => each! > 0.5)).toBe(true)
  })

  it('draws a large amount as its app does, with what became of the sign', () => {
    const pay = writtenLine({ text: 'Pay', y: 800 })
    const foot = writtenLine({ text: 'Google Pay', y: 2400 })
    const image = writtenReading([writtenAmount('gpay', '1,111', 'left out', { y: 600 }), pay, foot])
    const amountOf = (made: MaskedLine): ReadImage =>
      maskReading(image, { keep: ['Pay', 'Google Pay'], words: [], lines: { '1,111': made } })
    expect(findAmount(amountOf({ text: '890', sign: 'left out' }), 'gpay')).toMatchObject({
      value: 890,
      isCertain: true,
    })
    expect(findAmount(amountOf({ text: '7890', sign: 'digit' }), 'gpay')).toMatchObject({
      value: 890,
      isCertain: false,
    })
  })

  it('refuses a line that is not in the list, without naming it', () => {
    const { [NAME]: _, ...lines } = LIST.lines
    expect(() => maskReading(READING, { ...LIST, lines })).toThrow('Line 3 is not in the list.')
  })

  it.each(['To Asha Verma', 'O12345678901'])('refuses to keep "%s", which is no label of the apps', (text) => {
    const line = READING.lines.findIndex((each) => each.text === text) + 1
    expect(() => maskReading(READING, { ...LIST, keep: [...LIST.keep, text] })).toThrow(
      `Line ${line} is to stay, and has a word that is not the app’s own.`
    )
    expect(() => maskReading(READING, { ...LIST, words: ['to', text] })).toThrow('Word 2 of the list')
  })

  it.each(['Payment to Ravi Verma completed', 'Payment to VERONA completed', 'Payment to Natasha completed'])(
    'refuses "%s": a part of the value is in it',
    (text) => {
      expect(() => maskReading(READING, withLine({ text }))).toThrow('A part of line 3 stayed as it is.')
    }
  )
})

it('lets the labels of a receipt stay, and none of its values', () => {
  const file = 'tools/read-image/readings/masked/gpay-person.json'
  const { lines, ...image }: ReadImage = JSON.parse(readFileSync(file, 'utf8'))
  const stays = (line: ImageLine) => {
    try {
      return maskReading({ ...image, lines: [line] }, { keep: [line.text], words: [], lines: {} }).lines[0] === line
    } catch {
      return false
    }
  }

  expect(lines.filter(stays).map(({ text }) => text)).toEqual([
    'L',
    'Pay again',
    'Completed',
    'UPI reference number',
    'Google transaction ID',
    'POWERED BY',
    'UFI»',
    'UNIFIED PAYMENTS INTERFACE',
    'Google Pay',
  ])
})

describe('checkLaidOutAgain', () => {
  const [real] = writtenReading([{ text: 'To Asha', y: 400, x: 100 }]).lines
  const change = (how: (at: number) => { width?: number; confidence?: number }): ImageLine => {
    const [to, name] = real.words
    const characters = name.characters.map((each, i) => {
      const { width = each.box.width, confidence = each.confidence } = how(i)
      return { ...each, text: 'Ravi'[i], confidence, box: { ...each.box, width } }
    })
    return { ...real, words: [to, { ...name, text: 'Ravi', characters }] }
  }

  it('fails for the boxes or the confidences of the value that was there', () => {
    const error = 'A value kept its boxes.'
    expect(() =>
      checkLaidOutAgain(
        change(() => ({})),
        real,
        ['To']
      )
    ).toThrow(error)
    expect(() =>
      checkLaidOutAgain(
        change((i) => ({ confidence: i / 10 })),
        real,
        ['To']
      )
    ).toThrow(error)
    expect(() =>
      checkLaidOutAgain(
        change((i) => ({ width: 40 + i })),
        real,
        ['To']
      )
    ).toThrow(error)
  })

  it('fails for its boxes when they were only made larger', () => {
    const [to, name] = change((i) => ({ confidence: i / 10 })).words
    const larger = (box: ImageBox) => ({ ...box, width: Math.round(box.width * 1.5), height: box.height * 1.5 })
    const characters = name.characters.map((each) => ({ ...each, box: larger(each.box) }))
    const made = { ...real, words: [to, { ...name, box: larger(name.box), characters }] }
    expect(() => checkLaidOutAgain(made, real, ['To'])).toThrow('A value kept its boxes.')
  })

  it('takes others, and the app’s own words as they are', () => {
    expect(() =>
      checkLaidOutAgain(
        change((i) => ({ width: 40 + i, confidence: i / 10 })),
        real,
        ['To']
      )
    ).not.toThrow()
  })
})
