// Which scan reminders Rose plans (#294): a pure function of what was chosen, the last scan that read the inbox, what
// Android and SMS access allow, and now. Rose plans while it is open, two weeks ahead; nothing works in the background.
import type { NotificationState, Reminder, TimeOfDay } from '@/types/reminders'
import { scanDayWords } from './scan-ago'
import { mayRemind } from './scan-reminder-state'
import type { ScanReminderRhythm } from './scan-reminder-words'

/** A reminder for a gap comes no earlier than this after the last scan: Home's banner shows from then (#291). */
export const GAP_BEFORE_REMINDER = 72 * 60 * 60 * 1000

/** How many days ahead "Every day" is planned. Two weeks without opening Rose, and they stop (#296, row 12). */
export const DAYS_PLANNED = 14

/** The text of every scan reminder. It names no amount, no shop and no count: Rose has read nothing. */
export const REMINDER_TEXT = 'Tap to scan your bank SMS.'

export interface ReminderFacts {
  on: boolean
  rhythm: ScanReminderRhythm
  time: TimeOfDay
  /** Whether Rose may notify: undefined until it is known. */
  notify: NotificationState | undefined
  /** Whether Rose may read SMS: undefined until it is known. */
  smsAccess: boolean | undefined
  /** The last scan that read the inbox (`SMS.LAST_READ_AT`), or none before a first scan. */
  lastScan: Date | null
}

/**
 * The title of a reminder that shows at `shownAt`: "Last scan was on Fri, 14 Aug", with the year when the scan was in
 * another year than the moment it shows, not the one it was planned.
 */
export function reminderTitle(lastScan: Date, shownAt: Date): string {
  return `Last scan was ${scanDayWords(lastScan, shownAt)}`
}

/** The chosen time of day on the day `days` after `from`'s, in the phone's time zone. */
function timeOnDay(from: Date, days: number, { hour, minute }: TimeOfDay): Date {
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + days, hour, minute, 0, 0)
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/**
 * "After 3 days without a scan": the first chosen time that comes 72 hours or more after the last scan, so it never
 * comes before Home's banner. Once that moment has passed, nothing more for that gap.
 */
function gapMoments(lastScan: Date, time: TimeOfDay, now: Date): Date[] {
  const earliest = lastScan.getTime() + GAP_BEFORE_REMINDER
  const from = new Date(earliest)
  const sameDay = timeOnDay(from, 0, time)
  const moment = sameDay.getTime() >= earliest ? sameDay : timeOnDay(from, 1, time)
  return moment.getTime() > now.getTime() ? [moment] : []
}

/**
 * "Every day": the chosen time on each of the next 14 days that have one. A moment that has passed has none, and neither
 * has the day of the last scan.
 */
function dailyMoments(lastScan: Date, time: TimeOfDay, now: Date): Date[] {
  const moments: Date[] = []
  for (let day = 0; moments.length < DAYS_PLANNED; day++) {
    const moment = timeOnDay(now, day, time)
    if (moment.getTime() > now.getTime() && !isSameDay(moment, lastScan)) moments.push(moment)
  }
  return moments
}

/**
 * The reminders to plan now. None while reminders are off, without SMS access, while Android does not let Rose notify,
 * and before a first scan. Planning them replaces what was planned.
 */
export function remindersToPlan(facts: ReminderFacts, now: Date): Reminder[] {
  const { rhythm, time, lastScan } = facts
  if (!mayRemind(facts) || !lastScan) return []
  const moments = rhythm === 'every-day' ? dailyMoments(lastScan, time, now) : gapMoments(lastScan, time, now)
  return moments.map((moment) => ({
    at: moment.getTime(),
    title: reminderTitle(lastScan, moment),
    text: REMINDER_TEXT,
  }))
}
