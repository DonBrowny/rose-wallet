import { formatDayMonthYear } from './format-day-month-year'

describe('formatDayMonthYear', () => {
  it('formats the day, month and year', () => {
    expect(formatDayMonthYear(new Date(2026, 2, 5, 12))).toBe('5 Mar 2026')
    expect(formatDayMonthYear(new Date(2025, 11, 31))).toBe('31 Dec 2025')
  })

  it('leaves the year out when asked', () => {
    expect(formatDayMonthYear(new Date(2026, 0, 1), false)).toBe('1 Jan')
  })
})
