import { formatCalendarDate } from './format-calendar-date'

describe('formatCalendarDate', () => {
  it('pads to yyyy-MM-dd', () => {
    expect(formatCalendarDate(2024, 4, 5)).toBe('2024-04-05')
    expect(formatCalendarDate(2024, 12, 31)).toBe('2024-12-31')
  })
})
