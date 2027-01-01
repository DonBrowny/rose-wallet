import type { NotificationState } from '@/types/reminders'
import type { ScanReminderRhythm, ScanReminderRowState } from './scan-reminder-words'

export interface ScanReminderFacts {
  on: boolean
  rhythm: ScanReminderRhythm
  /** Whether Rose may notify: undefined until it is known. */
  notify: NotificationState | undefined
  /** Whether Rose may read SMS: undefined until it is known. */
  smsAccess: boolean | undefined
}

/**
 * What the row in Settings says. Without SMS access no reminder is sent: "Waiting for SMS access" when reminders were
 * on, Off when not. That goes before Android blocking the notifications, as on the screen (#296, #290 row 11). What is
 * not known yet counts as no obstacle.
 */
export function scanReminderRowState({ on, rhythm, notify, smsAccess }: ScanReminderFacts): ScanReminderRowState {
  if (!on) return 'off'
  if (smsAccess === false) return 'paused'
  if (notify === 'blocked' || notify === 'ask') return 'blocked'
  return rhythm
}

/** Whether reminders are sent: on, Rose may notify, and Rose may read SMS. Anything not known yet is a no. */
export function mayRemind({ on, notify, smsAccess }: Omit<ScanReminderFacts, 'rhythm'>): boolean {
  return on && notify === 'allowed' && smsAccess === true
}
