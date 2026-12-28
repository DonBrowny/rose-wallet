import type { ScreenshotReading } from '@/types/screenshot'
import { formatClock } from '@/utils/date/format-clock'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { formatCurrency } from '@/utils/formatter/format-currency'

/** What was read in a screenshot, for TalkBack: "Blue Tokai Coffee, ₹480, 28 Dec 2026, 9:12 AM". "" when nothing was. */
export function readingLine({ merchant, amount, date, status }: ScreenshotReading): string {
  return [
    merchant,
    amount == null ? null : formatCurrency(amount, !Number.isInteger(amount)),
    date && `${formatDayMonthYear(date)}, ${formatClock(date)}`,
    status,
  ]
    .filter(Boolean)
    .join(', ')
}
