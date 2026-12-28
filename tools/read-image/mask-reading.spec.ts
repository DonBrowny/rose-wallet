import { writtenAmount, writtenLine, writtenReading } from '@/test-utils/written-reading'
import type { ImageBox } from '@/types/read-image'
import { findAmount } from '@/utils/screenshot/find-amount'
import { maskReading, type MaskList } from './mask-reading'

const reading = writtenReading([
  { text: 'UPI reference number', y: 100, x: 100 },
  { text: 'O12345678901', y: 160, x: 100, confidence: 0.3 },
  { text: 'Payment to Asha Verma', y: 300, x: 100 },
])

const LIST: MaskList = {
  keep: ['UPI reference number'],
  words: ['Payment'],
  lines: { O12345678901: 'O98765432109', 'Payment to Asha Verma': 'Payment to Ravi Menon' },
}

describe('maskReading', () => {
  it('changes the characters, and not how sure the model is', () => {
    const masked = maskReading(reading, LIST)
    expect(masked.lines.map((line) => line.text)).toEqual([
      'UPI reference number',
      'O98765432109',
      'Payment to Ravi Menon',
    ])
    expect(masked.lines[2].words.map((word) => word.text)).toEqual(['Payment', 'to', 'Ravi', 'Menon'])
    expect(masked.lines[1].words[0].characters.map((each) => each.text).join('')).toBe('O98765432109')

    const confidences = (value: unknown) => JSON.stringify(value).match(/"confidence":[\d.]+/g)
    expect(confidences(masked)).toEqual(confidences(reading))
    // Without a digit in it, a line has the same boxes.
    const withoutText = (value: unknown) => JSON.stringify(value, (key, each) => (key === 'text' ? undefined : each))
    expect(withoutText(masked.lines[2])).toBe(withoutText(reading.lines[2]))
  })

  it('gives each digit the width of the made-up one, and keeps a large amount in the middle', () => {
    const amount = (text: string) => writtenAmount('gpay', text, 'left out', { y: 600 })
    const foot = writtenLine({ text: 'Google Pay', y: 2400 })
    const pay = writtenLine({ text: 'Pay', y: 800 })
    const list = { keep: ['Google Pay', 'Pay'], words: [], lines: { '1,111': '4,890' } }
    const [line] = maskReading(writtenReading([amount('1,111'), pay, foot]), list).lines
    const middle = (box: ImageBox) => box.x + box.width / 2
    expect(Math.abs(line.box.width - amount('4,890').box.width)).toBeLessThan(10)
    expect(Math.abs(middle(line.box) - middle(amount('4,890').box))).toBeLessThan(3)
    expect(line.words[0].characters.map(({ text }) => text).join('')).toBe('4,890')
    expect(findAmount(writtenReading([line, pay, foot]), 'gpay')).toMatchObject({ value: 4890, isCertain: true })
  })

  const withLine = (made: string) => ({ ...LIST, lines: { ...LIST.lines, 'Payment to Asha Verma': made } })

  it('refuses a line that is not in the list, without naming it', () => {
    const { 'Payment to Asha Verma': _, ...lines } = LIST.lines
    expect(() => maskReading(reading, { ...LIST, lines })).toThrow('Line 3 is not in the list.')
  })

  it.each(['Payment to Ravi Menons', 'Payment to ravi Menon', 'Payment to Ravi 12345'])(
    'refuses "%s": another shape',
    (made) => {
      expect(() => maskReading(reading, withLine(made))).toThrow('The made-up line 3 has another shape.')
    }
  )

  it('refuses a line that keeps a part of the value', () => {
    expect(() => maskReading(reading, withLine('Payment to Ravi Verma'))).toThrow('A part of line 3 stayed as it is.')
    expect(() => maskReading(reading, withLine('Payment to Ravi Berma'))).toThrow('A part of line 3 stayed as it is.')
  })
})
