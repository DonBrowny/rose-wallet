const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

/** "5 Mar 2026"; "5 Mar" when the year is left out. */
export function formatDayMonthYear(date: Date, withYear = true): string {
  const dayMonth = `${date.getDate()} ${MONTHS[date.getMonth()]}`
  return withYear ? `${dayMonth} ${date.getFullYear()}` : dayMonth
}
