/** "14 days left", "1 day left". */
export function daysLeftLabel(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'} left`
}
