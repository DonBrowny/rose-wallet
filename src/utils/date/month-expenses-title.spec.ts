import { monthExpensesTitle } from './month-expenses-title'

const NOW = new Date(2026, 7, 18)

describe('monthExpensesTitle', () => {
  it('names the month in the current year', () => {
    expect(monthExpensesTitle(2026, 7, NOW)).toBe('August expenses')
    expect(monthExpensesTitle(2026, 0, NOW)).toBe('January expenses')
  })

  it('adds the year for another year', () => {
    expect(monthExpensesTitle(2025, 11, NOW)).toBe('December 2025 expenses')
  })
})
