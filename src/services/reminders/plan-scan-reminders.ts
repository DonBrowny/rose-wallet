// The one function that plans scan reminders (#293, #294). Rose plans while it is open: at each start and each time it
// comes to the front (useReminderStart()), after a scan that read the inbox (scanMessages()), and after each change in
// Settings › Scan reminders. What is planned is remindersToPlan()'s.
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { Reminder } from '@/types/reminders'
import { storage } from '@/utils/mmkv/storage'
import { remindersToPlan } from '@/utils/reminder/reminders-to-plan'
import { mayRemind } from '@/utils/reminder/scan-reminder-state'
import { canRemind, clearReminders, notificationState, planReminders } from './reminders'
import { readScanReminderSettings } from './scan-reminder-settings'

export interface PlanOptions {
  /** Takes Rose's reminder out of the shade first: a scan that read the inbox answers it. */
  clearShade?: boolean
}

let last: Promise<void> = Promise.resolve()

/**
 * What this process last told Android: 'clear', or the reminders it planned. The same plan is not sent again, so that
 * two screens that plan for one change, or a return to the front that changed nothing, plan once. A new process knows
 * nothing, and plans.
 */
let lastPlan: string | undefined

/** For specs: forget what was planned, as a new process does. */
export function forgetLastPlan(): void {
  lastPlan = undefined
}

/**
 * Plans the reminders as they were chosen, from what is kept and what Android says now. Off, without SMS access, or
 * while Rose may not notify: nothing is planned, and a reminder in the shade is taken out. One plan at a time, in the
 * order they were asked for, so the last change wins.
 */
export function planScanReminders(options: PlanOptions = {}): Promise<void> {
  const next = last.then(() => planNow(new Date(), options))
  last = next.catch(() => {})
  return next
}

async function planNow(now: Date, { clearShade = false }: PlanOptions): Promise<void> {
  // First, so that the reminder leaves the shade also when a state below can't be read.
  if (clearShade) {
    lastPlan = undefined
    await clearReminders()
    lastPlan = 'clear'
  }
  const settings = readScanReminderSettings()
  const [notify, sms] = await Promise.all([notificationState(), SMSPermissionService.checkPermission()])
  if (!canRemind() || !mayRemind({ on: settings.on, notify, smsAccess: sms.granted })) {
    await tell('clear', clearReminders)
    return
  }
  const lastRead = storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)
  const reminders = remindersToPlan(
    { ...settings, notify, smsAccess: sms.granted, lastScan: lastRead === undefined ? null : new Date(lastRead) },
    now
  )
  await tell(planKey(reminders), () => planReminders(reminders))
}

function planKey(reminders: readonly Reminder[]): string {
  return JSON.stringify(reminders.map(({ at, title, text }) => [at, title, text]))
}

/** Does it, unless it was the last thing done. A failure is not remembered, so the next call tries again. */
async function tell(plan: string, send: () => Promise<void>): Promise<void> {
  if (plan === lastPlan) return
  lastPlan = undefined
  await send()
  lastPlan = plan
}
