// Scan reminders as Android has them (modules/rose-reminders): whether Rose may notify, the notifications planned for
// later, the tap that opened Rose, and Android's time picker. What a reminder says and when it comes is #294.
//
// Rose plans while it is open, and nothing of Rose works in the background: at a reminder's moment Android wakes one
// small receiver, which shows the prepared notification. Android forgets the plan when the phone restarts, until Rose
// is opened again.
import { themeInUse } from '@/theme/active-theme'
import { light } from '@/theme/light'
import type { NotificationState, Reminder, TimeOfDay } from '@/types/reminders'
import { nativeReminders } from './rose-reminders'

/**
 * The colour of a reminder's icon, in every theme: Light's brand. A planned reminder can't follow a later change of
 * theme (#296, row 15).
 */
export const REMINDER_COLOR = light.colors.brand

const STATES: readonly string[] = ['allowed', 'ask', 'blocked'] satisfies NotificationState[]

const toState = (value: string): NotificationState =>
  STATES.includes(value) ? (value as NotificationState) : 'blocked'

/** A plan that this build can't make. */
export class RemindersUnavailableError extends Error {
  readonly code = 'NOT_IN_THIS_BUILD'
  constructor() {
    super('This build has no scan reminders')
  }
}

/**
 * Whether this build can remind: it has the native module and declares the notification permission. A store build
 * does not until #295, and a development build made before #292 has no module.
 */
export function canRemind(): boolean {
  return nativeReminders()?.isAvailable() ?? false
}

/** Whether Rose may notify now. A build that can't remind is blocked, also before Android 13, where none asks. */
export async function notificationState(): Promise<NotificationState> {
  const reminders = nativeReminders()
  return reminders?.isAvailable() ? toState(await reminders.state()) : 'blocked'
}

/**
 * Android's own question, where it still asks, and the state after the answer. Where it asks none (before Android 13,
 * allowed already, blocked) this is the state as it is.
 */
export async function askToNotify(): Promise<NotificationState> {
  const reminders = nativeReminders()
  return reminders?.isAvailable() ? toState(await reminders.ask()) : 'blocked'
}

/** Opens Android's settings of Rose's notifications. Does nothing in a build without the module. */
export async function openNotificationSettings(): Promise<void> {
  await nativeReminders()?.openSettings()
}

function checked(reminder: Reminder): Reminder {
  const { at, title, text } = reminder
  if (!Number.isSafeInteger(at) || at <= 0) throw new Error(`A reminder needs a moment: ${at}`)
  if (!title.trim() || !text.trim()) throw new Error('A reminder needs a title and a text')
  return { at, title, text }
}

/**
 * Replaces everything that was planned with these, each a notification at its moment. A new one takes the place of
 * the one in the shade: Rose never shows two. None clears the plan and leaves the shade alone.
 * Rejects with a RemindersUnavailableError in a build that can't remind (canRemind()).
 */
export async function planReminders(reminders: readonly Reminder[]): Promise<void> {
  const planned = reminders.map(checked)
  const native = nativeReminders()
  if (!native?.isAvailable()) throw new RemindersUnavailableError()
  await native.plan(planned, REMINDER_COLOR)
}

/** What is planned, by moment. After a restart of the phone nothing is, until a plan is made again. */
export async function plannedReminders(): Promise<Reminder[]> {
  return (await nativeReminders()?.planned()) ?? []
}

/** Nothing planned, and nothing of Rose in the shade. */
export async function clearReminders(): Promise<void> {
  await nativeReminders()?.clear()
}

/**
 * Whether a tap on Rose's own reminder opened Rose since this was last asked: true once, then false. Neither a
 * `rosewallet://` link nor another app's intent can make it true.
 */
export async function wasOpenedByReminder(): Promise<boolean> {
  return (await nativeReminders()?.openedByReminder()) ?? false
}

/**
 * Android's own time picker, set to `time`, in 12 or 24 hours as the phone is set, and in the colours of the theme the
 * app is drawn in (while it follows the phone, Light or Dark by the phone's mode). The chosen time, or null when it is
 * closed (and in a build without the module).
 */
export async function pickTime(time: TimeOfDay): Promise<TimeOfDay | null> {
  const { hour, minute } = time
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error(`${hour}:${minute} is no time of day`)
  }
  const native = nativeReminders()
  if (!native) return null
  try {
    return (await native.pickTime(hour, minute, themeInUse())) ?? null
  } catch {
    // A development build made before the picker took a theme rejects three arguments: it opens Android's own picker.
    // Any other failure rejects again here.
    const pickUnthemed = native.pickTime as unknown as (hour: number, minute: number) => Promise<TimeOfDay | null>
    return (await pickUnthemed(hour, minute)) ?? null
  }
}
