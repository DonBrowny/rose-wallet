import { formatDayMonthYear } from '@/utils/date/format-day-month-year'

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/** Whole days of 24 hours from `since` to `now`, so that 3 is 72 hours: the banner's rule. Never less than 0. */
export function wholeDaysSince(since: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - since.getTime()) / DAY_MS))
}

/**
 * How long ago a scan was, in the banner's title and on the result of a late scan: "5 days ago", "2 weeks ago" from 14
 * days, "2 months ago" from 60 days, "over a year ago" from 365 days. Below 3 days, which no reminder shows: "today",
 * "yesterday", "2 days ago".
 */
export function daysAgoWords(days: number): string {
  if (days >= 365) return 'over a year ago'
  // 30 days to the month, and never 12 of them: that is "over a year".
  if (days >= 60) return `${Math.min(11, Math.floor(days / 30))} months ago`
  if (days >= 14) return `${Math.floor(days / 7)} weeks ago`
  if (days >= 2) return `${days} days ago`
  return days === 1 ? 'yesterday' : 'today'
}

/** The words of the count from a moment: "5 days ago". */
export function scanAgo(since: Date, now: Date): string {
  return daysAgoWords(wholeDaysSince(since, now))
}

/**
 * The day of the last scan, as a reminder names it: "on Fri, 14 Aug", with the year when it is not this one ("on Thu,
 * 14 Aug 2025"). A reminder can lie in the shade for days, and a count would become untrue there.
 */
export function scanDayWords(day: Date, now: Date): string {
  const withYear = day.getFullYear() !== now.getFullYear()
  return `on ${WEEKDAYS[day.getDay()]}, ${formatDayMonthYear(day, withYear)}`
}
