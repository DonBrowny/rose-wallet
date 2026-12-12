import { formatCalendarDate } from '@/utils/statement/format-calendar-date'

/** The yyyy-MM-dd day an instant falls on, in the device's time zone. */
export function toLocalCalendarDate(date: Date): string {
  return formatCalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
}
