import type { DayInput } from '@/theme/pace'

/** The day of the month, and how many days that month has. */
export function monthDays(now: Date): DayInput {
  return { day: now.getDate(), daysInMonth: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() }
}
