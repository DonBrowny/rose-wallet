export interface MonthOption {
  year: number
  month: number
  label: string
  isCurrentMonth: boolean
}

export interface CalendarMonth {
  year: number
  /** 0-11, as in Date */
  month: number
}

function getMonthLabel(index: number, year: number, month: number): string {
  if (index === 0) return 'This Month'
  if (index === 1) return 'Last Month'
  return new Date(year, month, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
}

function calculateMonthDiff(fromYear: number, fromMonth: number, toYear: number, toMonth: number): number {
  return (fromYear - toYear) * 12 + (fromMonth - toMonth) + 1
}

/**
 * The months to pick from, newest first: from `now` back to `startMonth`.
 * Only the current month when there is no start month or it is in the future.
 */
export function generateMonthOptions(startMonth: CalendarMonth | null, now: Date = new Date()): MonthOption[] {
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth()

  const monthCount = startMonth
    ? Math.max(1, calculateMonthDiff(currentYear, currentMonth, startMonth.year, startMonth.month))
    : 1

  return Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(currentYear, currentMonth - index, 1)
    const year = date.getFullYear()
    const month = date.getMonth()

    return {
      year,
      month,
      label: getMonthLabel(index, year, month),
      isCurrentMonth: index === 0,
    }
  })
}
