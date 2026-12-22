import { formatDateRange, formatPeriod } from './format-date-range'

describe('formatDateRange', () => {
  it('names the year once when both dates share it', () => {
    expect(formatDateRange(new Date(2026, 2, 2), new Date(2026, 2, 31))).toBe('2 Mar – 31 Mar 2026')
  })

  it('names both years when they differ', () => {
    expect(formatDateRange(new Date(2025, 3, 1), new Date(2026, 2, 31))).toBe('1 Apr 2025 – 31 Mar 2026')
  })

  it('gives one date for a single day', () => {
    expect(formatDateRange(new Date(2026, 2, 2, 9), new Date(2026, 2, 2, 12))).toBe('2 Mar 2026')
  })

  it('gives a dash without dates', () => {
    expect(formatDateRange(null, new Date())).toBe('-')
  })
})

describe('formatPeriod', () => {
  it('names the month once within a month', () => {
    expect(formatPeriod(new Date(2026, 11, 1), new Date(2026, 11, 14))).toBe('1 – 14 Dec 2026')
  })

  it('names both months when they differ', () => {
    expect(formatPeriod(new Date(2026, 1, 20), new Date(2026, 2, 11))).toBe('20 Feb – 11 Mar 2026')
  })

  it('names both years when they differ, even in the same month', () => {
    expect(formatPeriod(new Date(2025, 2, 1), new Date(2026, 2, 31))).toBe('1 Mar 2025 – 31 Mar 2026')
  })

  it('gives one date for a single day, and a dash without dates', () => {
    expect(formatPeriod(new Date(2026, 2, 2, 9), new Date(2026, 2, 2, 12))).toBe('2 Mar 2026')
    expect(formatPeriod(null, null)).toBe('-')
  })
})
