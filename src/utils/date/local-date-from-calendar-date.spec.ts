import { localDateFromCalendarDate } from './local-date-from-calendar-date'
import { toLocalCalendarDate } from './to-local-calendar-date'

describe('localDateFromCalendarDate', () => {
  it('gives local noon by default', () => {
    expect(localDateFromCalendarDate('2026-03-02')).toEqual(new Date(2026, 2, 2, 12))
  })

  it('adds days across month and year ends, at the given hour', () => {
    expect(localDateFromCalendarDate('2026-03-31', 1, 0)).toEqual(new Date(2026, 3, 1, 0))
    expect(localDateFromCalendarDate('2026-01-01', -1, 0)).toEqual(new Date(2025, 11, 31, 0))
  })

  it('round-trips with toLocalCalendarDate', () => {
    expect(toLocalCalendarDate(localDateFromCalendarDate('2024-02-29'))).toBe('2024-02-29')
  })

  it('throws on text that is not a calendar date', () => {
    expect(() => localDateFromCalendarDate('02/03/2026')).toThrow('not a yyyy-MM-dd date')
  })
})

describe('toLocalCalendarDate', () => {
  it('gives the local day of an instant', () => {
    expect(toLocalCalendarDate(new Date(2026, 2, 2, 0, 0))).toBe('2026-03-02')
    expect(toLocalCalendarDate(new Date(2026, 2, 2, 23, 59))).toBe('2026-03-02')
  })
})
