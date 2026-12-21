/** "August expenses" in the year `now` is in, "August 2025 expenses" in another. `month` is 0-11. */
export function monthExpensesTitle(year: number, month: number, now: Date): string {
  const date = new Date(year, month, 1)
  const options: Intl.DateTimeFormatOptions =
    year === now.getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' }
  return `${date.toLocaleDateString('en-US', options)} expenses`
}
