import { writtenReading } from '@/test-utils/written-reading'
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
  it('changes the characters, and nothing else', () => {
    const masked = maskReading(reading, LIST)
    expect(masked.lines.map((line) => line.text)).toEqual([
      'UPI reference number',
      'O98765432109',
      'Payment to Ravi Menon',
    ])
    expect(masked.lines[2].words.map((word) => word.text)).toEqual(['Payment', 'to', 'Ravi', 'Menon'])
    expect(masked.lines[1].words[0].characters.map((each) => each.text).join('')).toBe('O98765432109')

    const withoutText = (value: unknown) => JSON.stringify(value, (key, each) => (key === 'text' ? undefined : each))
    expect(withoutText(masked)).toBe(withoutText(reading))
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
