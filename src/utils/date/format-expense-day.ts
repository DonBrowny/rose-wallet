import { getDateKey } from './get-date-key'

/** "Today · 9:12 AM" (or "Today" without the time), "Yesterday", "Sat, 16 Aug". */
export function formatExpenseDay(date: Date, now: Date, withTime = true): string {
  const key = getDateKey(date)

  if (key === getDateKey(now)) {
    if (!withTime) return 'Today'
    // Newer ICU versions put a narrow no-break space before AM.
    const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace('\u202f', ' ')
    return `Today · ${time}`
  }

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (key === getDateKey(yesterday)) return 'Yesterday'

  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}
