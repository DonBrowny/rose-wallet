import { formatClock } from './format-clock'

// Built from parts: ICU versions differ on the comma before the year.
function dayMonth(date: Date): string {
  return `${date.getDate()} ${date.toLocaleDateString('en-US', { month: 'short' })}`
}

/** "Tue, 18 Aug 2026 · 9:12 AM", or "Tue, 18 Aug 2026" for an expense with no time (a statement row). */
export function formatExpenseMoment(date: Date, withTime: boolean): string {
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' })
  const day = `${weekday}, ${dayMonth(date)} ${date.getFullYear()}`
  return withTime ? `${day} · ${formatClock(date)}` : day
}

/** "14 Dec · 9:21 AM", or "14 Dec": the date on a message card. */
export function formatShortMoment(date: Date, withTime: boolean): string {
  return withTime ? `${dayMonth(date)} · ${formatClock(date)}` : dayMonth(date)
}
