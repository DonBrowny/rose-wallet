import { monthDays } from './month-days'

describe('monthDays', () => {
  it.each([
    [new Date(2026, 7, 18), { day: 18, daysInMonth: 31 }],
    [new Date(2028, 1, 29), { day: 29, daysInMonth: 29 }],
    [new Date(2026, 11, 31), { day: 31, daysInMonth: 31 }],
  ])('%s', (now, days) => {
    expect(monthDays(now)).toEqual(days)
  })
})
