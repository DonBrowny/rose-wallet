import { formatExpenseMoment, formatShortMoment } from './format-expense-moment'

const MORNING = new Date(2026, 7, 18, 9, 12)
const EVENING = new Date(2026, 11, 14, 21, 5)

describe('formatExpenseMoment', () => {
  it('gives the weekday, date, year and time', () => {
    expect(formatExpenseMoment(MORNING, true)).toBe('Tue, 18 Aug 2026 · 9:12 AM')
    expect(formatExpenseMoment(EVENING, true)).toBe('Mon, 14 Dec 2026 · 9:05 PM')
  })

  it('leaves out the time when there is none', () => {
    expect(formatExpenseMoment(MORNING, false)).toBe('Tue, 18 Aug 2026')
  })
})

describe('formatShortMoment', () => {
  it('gives the date and time', () => {
    expect(formatShortMoment(EVENING, true)).toBe('14 Dec · 9:05 PM')
  })

  it('leaves out the time when there is none', () => {
    expect(formatShortMoment(EVENING, false)).toBe('14 Dec')
  })
})
