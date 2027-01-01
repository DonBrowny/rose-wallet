import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import {
  FIRST_SCAN_REMINDER_SETTINGS,
  minuteOfDay,
  readScanReminderSettings,
  toRhythm,
  toTime,
} from './scan-reminder-settings'

beforeEach(() => storage.clearAll())

it('starts off, after 3 days without a scan, at 9:00 PM', () => {
  expect(readScanReminderSettings()).toEqual({ on: false, rhythm: 'after-3-days', time: { hour: 21, minute: 0 } })
  expect(FIRST_SCAN_REMINDER_SETTINGS).toEqual(readScanReminderSettings())
})

it('reads what was kept', () => {
  storage.set(MMKV_KEYS.REMINDERS.ON, true)
  storage.set(MMKV_KEYS.REMINDERS.RHYTHM, 'every-day')
  storage.set(MMKV_KEYS.REMINDERS.TIME, 7 * 60 + 45)

  expect(readScanReminderSettings()).toEqual({ on: true, rhythm: 'every-day', time: { hour: 7, minute: 45 } })
})

it('forgets them with the rest of the settings, as Reset app does', () => {
  storage.set(MMKV_KEYS.REMINDERS.ON, true)
  storage.set(MMKV_KEYS.REMINDERS.RHYTHM, 'every-day')
  storage.set(MMKV_KEYS.REMINDERS.TIME, 60)
  storage.clearAll()

  expect(readScanReminderSettings()).toEqual(FIRST_SCAN_REMINDER_SETTINGS)
})

it.each([undefined, '', 'weekly'])('takes the first rhythm for %j', (value) => {
  expect(toRhythm(value)).toBe('after-3-days')
})

it.each([undefined, -1, 24 * 60, 30.5, Number.NaN])('takes 9:00 PM for %j', (value) => {
  expect(toTime(value)).toEqual({ hour: 21, minute: 0 })
})

it.each([
  [{ hour: 0, minute: 0 }, 0],
  [{ hour: 21, minute: 0 }, 1260],
  [{ hour: 23, minute: 59 }, 1439],
])('keeps %j as %d minutes after midnight, and reads it back', (time, minutes) => {
  expect(minuteOfDay(time)).toBe(minutes)
  expect(toTime(minutes)).toEqual(time)
})
