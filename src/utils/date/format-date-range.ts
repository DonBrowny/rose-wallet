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
