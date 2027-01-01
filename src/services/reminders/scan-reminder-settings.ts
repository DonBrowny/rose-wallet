// What the user chose in Settings › Scan reminders (#293), kept in MMKV: whether reminders are on, the rhythm and the
// time of day. Every change is saved at once. Reset app forgets them with the rest of MMKV.
import type { TimeOfDay } from '@/types/reminders'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import type { ScanReminderRhythm } from '@/utils/reminder/scan-reminder-words'

export interface ScanReminderSettings {
  on: boolean
  rhythm: ScanReminderRhythm
  /** Around when a reminder comes, in the phone's time zone. */
  time: TimeOfDay
}

/** As it starts: off, after 3 days without a scan, 9:00 PM. */
export const FIRST_SCAN_REMINDER_SETTINGS: ScanReminderSettings = {
  on: false,
  rhythm: 'after-3-days',
  time: { hour: 21, minute: 0 },
}

const RHYTHMS: readonly string[] = ['after-3-days', 'every-day'] satisfies ScanReminderRhythm[]
const MINUTES_IN_A_DAY = 24 * 60

/** The kept rhythm, or the first one when none is kept (or one this version does not know). */
export function toRhythm(value: string | undefined): ScanReminderRhythm {
  return value !== undefined && RHYTHMS.includes(value)
    ? (value as ScanReminderRhythm)
    : FIRST_SCAN_REMINDER_SETTINGS.rhythm
}

/** The kept time of day, in minutes after midnight, or 9:00 PM when none is kept (or it is no time of day). */
export function toTime(minutes: number | undefined): TimeOfDay {
  if (minutes === undefined || !Number.isInteger(minutes) || minutes < 0 || minutes >= MINUTES_IN_A_DAY) {
    return FIRST_SCAN_REMINDER_SETTINGS.time
  }
  return { hour: Math.floor(minutes / 60), minute: minutes % 60 }
}

/** A time of day as it is kept: minutes after midnight. */
export function minuteOfDay({ hour, minute }: TimeOfDay): number {
  return hour * 60 + minute
}

/** What is kept now, for code that is not a screen (the plan of #294). A screen uses useScanReminders(). */
export function readScanReminderSettings(): ScanReminderSettings {
  return {
    on: storage.getBoolean(MMKV_KEYS.REMINDERS.ON) ?? FIRST_SCAN_REMINDER_SETTINGS.on,
    rhythm: toRhythm(storage.getString(MMKV_KEYS.REMINDERS.RHYTHM)),
    time: toTime(storage.getNumber(MMKV_KEYS.REMINDERS.TIME)),
  }
}
