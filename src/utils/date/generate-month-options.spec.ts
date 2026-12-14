import { generateMonthOptions } from './generate-month-options'

// Months are 0-based, as in Date.
const NOW = new Date(2026, 11, 14)

describe('generateMonthOptions', () => {
  it('lists only the current month when there is no start month', () => {
    expect(generateMonthOptions(null, NOW)).toEqual([
      { year: 2026, month: 11, label: 'This Month', isCurrentMonth: true },
    ])
  })

  it('lists every month from now back to the start month, newest first', () => {
    const options = generateMonthOptions({ year: 2025, month: 1 }, NOW)

    expect(options).toHaveLength(23)
    expect(options.slice(0, 3).map((o) => o.label)).toEqual(['This Month', 'Last Month', 'Oct 26'])
    expect(options[options.length - 1]).toEqual({ year: 2025, month: 1, label: 'Feb 25', isCurrentMonth: false })
  })

  it('goes back before May 2025 when the start month is older', () => {
    const options = generateMonthOptions({ year: 2024, month: 11 }, NOW)

    expect(options[options.length - 1]).toMatchObject({ year: 2024, month: 11 })
  })

  it('lists only the current month when the start month is in the future', () => {
    expect(generateMonthOptions({ year: 2027, month: 0 }, NOW).map((o) => o.month)).toEqual([11])
  })
})
