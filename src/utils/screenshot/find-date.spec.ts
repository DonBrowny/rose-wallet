import { writtenLine, type WrittenLine } from '@/test-utils/written-reading'
import { findDate } from './find-date'

const NOW = new Date(2026, 11, 28, 12)
function dateIn(lines: (string | WrittenLine)[], now = NOW) {
  const written = lines.map((line, i) =>
    writtenLine(typeof line === 'string' ? { text: line, y: 100 + i * 200, x: 100 } : line)
  )
  const found = findDate(written, now)
  return found && { date: found.date, isCertain: found.isCertain }
}

describe('findDate', () => {
  it.each([
    ['14 Nov 2026, 4:05 pm', new Date(2026, 10, 14, 16, 5)],
    ['9th Nov 26, 06:40 am', new Date(2026, 10, 9, 6, 40)],
    ['1st Dec 26, 12:15 am', new Date(2026, 11, 1, 0, 15)],
    ['2 Dec 2026, 12:15 pm', new Date(2026, 11, 2, 12, 15)],
    ['14 Nov 2026, 16:05', new Date(2026, 10, 14, 16, 5)],
    ['Nov 14, 2026 4:05 PM', new Date(2026, 10, 14, 16, 5)],
    ['04:05 pm on 14 November 2026', new Date(2026, 10, 14, 16, 5)],
    ['14/11/2026, 4:05 p.m.', new Date(2026, 10, 14, 16, 5)],
    // A zero that is read as the letter O.
    ['O9th Nov 26, O6:4O pm', new Date(2026, 10, 9, 18, 40)],
    ['14 Nov, 4:05 pm', new Date(2026, 10, 14, 16, 5)],
    ['30 Dec, 4:05 pm', new Date(2025, 11, 30, 16, 5)],
  ])('%s', (text, date) => {
    expect(dateIn([text])).toEqual({ date, isCertain: true })
  })

  it('goes on in the next line of its column', () => {
    const day = { text: '9th Nov 26,', y: 1030, x: 576, height: 30 }
    const beside = { text: '063517240988', y: 1030, x: 118, height: 26 }
    const date = new Date(2026, 10, 9, 18, 40)
    expect(dateIn([beside, day, { text: '06:40 pm', y: 1079, x: 576 }])).toEqual({ date, isCertain: true })
    const longer = { ...day, text: '9th Nov 26, 06:40' }
    expect(dateIn([beside, longer, { text: 'pm', y: 1090, x: 577, height: 20 }])).toEqual({ date, isCertain: true })
  })

  it('is not certain without am or pm, or without a time', () => {
    expect(dateIn(['14 Nov 2026, 4:05'])).toEqual({ date: new Date(2026, 10, 14, 4, 5), isCertain: false })
    expect(dateIn(['14 Nov 2026'])).toEqual({ date: new Date(2026, 10, 14, 12), isCertain: false })
  })

  it('is not certain of a later one, of one of two, of one in a sentence, or of a digit in doubt', () => {
    expect(dateIn(['29 Dec 2026, 4:05 pm'])?.isCertain).toBe(false)
    expect(dateIn(['14 Nov 2026, 4:05 pm', '15 Nov 2026, 4:05 pm'])?.isCertain).toBe(false)
    expect(dateIn(['Rent paid on 14 Nov 2026, 4:05 pm'])?.isCertain).toBe(false)
    expect(dateIn([{ text: '14 Nov 2026, 4:05 pm', y: 100, confidence: 0.4 }])?.isCertain).toBe(false)
  })

  describe('with a letter in doubt', () => {
    const withDoubt = (text: string, ...places: number[]) => {
      const line = writtenLine({ text, y: 100, x: 100 })
      let at = -1
      const words = line.words.map((word) => {
        // The space before the word.
        at += 1
        const characters = word.characters.map((each) => (places.includes(at++) ? { ...each, confidence: 0.1 } : each))
        return { ...word, characters }
      })
      return findDate([{ ...line, words }], NOW)?.isCertain
    }

    it('is not certain where it could be another month, or the other half of the day', () => {
      expect(withDoubt('14 Jun 2026, 4:05 pm', 4)).toBe(false)
      expect(withDoubt('14 Jun 2026, 4:05 pm', 5)).toBe(false)
      expect(withDoubt('14 Nov 2026, 4:05 pm', 3, 4, 5)).toBe(false)
      expect(withDoubt('14 Nov 2026, 4:05 pm', 18)).toBe(false)
    })

    it('is certain where only one month has the other letters', () => {
      expect(withDoubt('14 Nov 2026, 4:05 pm')).toBe(true)
      expect(withDoubt('14 Nov 2026, 4:05 pm', 5)).toBe(true)
      expect(withDoubt('9th Nov 2026, 4:05 pm', 1, 2)).toBe(true)
    })
  })

  it('is not certain of a year before UPI', () => {
    expect(dateIn(['14 Nov 1926, 4:05 pm'])).toEqual({ date: new Date(1926, 10, 14, 16, 5), isCertain: false })
    expect(dateIn(['14 Nov 2015, 4:05 pm'])?.isCertain).toBe(false)
    expect(dateIn(['14 Nov 2016, 4:05 pm'])?.isCertain).toBe(true)
  })

  it('takes the one that stands alone before one in a sentence', () => {
    const date = new Date(2026, 10, 14, 16, 5)
    expect(dateIn(['Rent for 1 Nov 2026', '14 Nov 2026, 4:05 pm'])).toEqual({ date, isCertain: true })
  })

  it('finds a 29 February without a year in the last leap year', () => {
    expect(dateIn(['29 Feb, 4:05 pm'])?.date).toEqual(new Date(2024, 1, 29, 16, 5))
  })

  it.each([
    '31 Feb 2026, 4:05 pm',
    'gth Nov 26, 06:40 pm',
    '45 Nov 2026',
    '9:41',
    'Axis Bank 4321',
    '609218852764',
    '',
  ])('none in "%s"', (text) => {
    expect(text ? dateIn([text]) : dateIn([])).toBeNull()
  })
})
