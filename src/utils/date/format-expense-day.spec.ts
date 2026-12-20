import { formatExpenseDay } from './format-expense-day'

const now = new Date(2026, 8, 1, 9, 30)

describe('formatExpenseDay', () => {
  it('shows the time for today', () => {
    expect(formatExpenseDay(new Date(2026, 8, 1, 9, 12), now)).toBe('Today · 9:12 AM')
  })

  it('leaves the time out when asked', () => {
    expect(formatExpenseDay(new Date(2026, 8, 1, 12), now, false)).toBe('Today')
  })

  it('knows yesterday across a month end', () => {
    expect(formatExpenseDay(new Date(2026, 7, 31, 23, 59), now)).toBe('Yesterday')
  })

  it('shows the weekday and date for older days', () => {
    expect(formatExpenseDay(new Date(2026, 7, 15), now)).toBe('Sat, 15 Aug')
  })
})
