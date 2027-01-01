// The one function that plans scan reminders (#293, #294). Settings › Scan reminders calls it after each change, and
// Settings and that screen each time they come back to the front with something changed (notifications allowed in
// Android's settings, SMS access back). What is planned, and when, is #294's: remindersToPlan().
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import type { Reminder } from '@/types/reminders'
import { mayRemind } from '@/utils/reminder/scan-reminder-state'
import { canRemind, clearReminders, notificationState, planReminders } from './reminders'
import { readScanReminderSettings, type ScanReminderSettings } from './scan-reminder-settings'

/**
 * The reminders to plan for these settings, from `now`. Nothing yet: #294 writes it. It is only asked while reminders
 * are on, Rose may notify and Rose may read SMS.
 */
export function remindersToPlan(_settings: ScanReminderSettings, _now: Date): Reminder[] {
  return []
}

let last: Promise<void> = Promise.resolve()

/**
 * Plans the reminders as they were chosen, from what is kept and what Android says now. Off, without SMS access, or
 * while Rose may not notify: nothing is planned, and a reminder in the shade is taken out. One plan at a time, in the
 * order they were asked for, so the last change wins.
 */
export function planScanReminders(): Promise<void> {
  const next = last.then(() => planNow(new Date()))
  last = next.catch(() => {})
  return next
}

async function planNow(now: Date): Promise<void> {
  const settings = readScanReminderSettings()
  const [notify, sms] = await Promise.all([notificationState(), SMSPermissionService.checkPermission()])
  if (!canRemind() || !mayRemind({ on: settings.on, notify, smsAccess: sms.granted })) {
    await clearReminders()
    return
  }
  await planReminders(remindersToPlan(settings, now))
}
