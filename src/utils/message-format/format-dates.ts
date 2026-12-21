import { formatClock } from '@/utils/date/format-clock'
import { formatDateRange } from '@/utils/date/format-date-range'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { getDateKey } from '@/utils/date/get-date-key'

/** "20 May – 18 Aug", "18 Aug" for one day; with the year when a date is not in this one. */
export function formatMessageDates(from: Date, to: Date, now: Date): string {
  const year = now.getFullYear()
  if (from.getFullYear() !== year || to.getFullYear() !== year) return formatDateRange(from, to)
  if (getDateKey(from) === getDateKey(to)) return formatDayMonthYear(to, false)
  return `${formatDayMonthYear(from, false)} – ${formatDayMonthYear(to, false)}`
}

/** "18 Aug, 6:02 AM"; with the year when it is not this one. */
export function formatScanTime(date: Date, now: Date): string {
  return `${formatDayMonthYear(date, date.getFullYear() !== now.getFullYear())}, ${formatClock(date)}`
}
