import { formatDayMonthYear } from './format-day-month-year'

/** "2 Mar – 31 Mar 2026", or with both years when they differ; "-" without dates. */
export function formatDateRange(start: Date | null, end: Date | null): string {
  if (!start || !end) return '-'
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()
  if (sameDay) return formatDayMonthYear(end)
  const sameYear = start.getFullYear() === end.getFullYear()
  return `${formatDayMonthYear(start, !sameYear)} – ${formatDayMonthYear(end)}`
}

/** As formatDateRange, but a range within one month names the month once: "1 – 14 Dec 2026" (Past imports). */
export function formatPeriod(start: Date | null, end: Date | null): string {
  const oneMonth = start && end && start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()
  if (!oneMonth || start.getDate() === end.getDate()) return formatDateRange(start, end)
  return `${start.getDate()} – ${formatDayMonthYear(end)}`
}
