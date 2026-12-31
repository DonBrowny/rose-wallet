import type { BadgeTone } from '@/ui/atoms/badge/badge.styles'

/** How often Rose reminds: once after 3 days without a scan, or every day. One at a time. */
export type ScanReminderRhythm = 'after-3-days' | 'every-day'

/**
 * What the row in Settings says: off, on with its rhythm, blocked by Android, or on and waiting for SMS access. When
 * both of the last two apply, the caller picks one.
 */
export type ScanReminderRowState = 'off' | ScanReminderRhythm | 'blocked' | 'paused'

const NO_BREAK = '\u00A0'

/**
 * "9:00 PM", as Rose writes times elsewhere, with a space that never breaks: the time and its AM or PM stay on one line.
 */
export function formatReminderTime(hour: number, minute: number): string {
  const half = hour < 12 ? 'AM' : 'PM'
  const clock = hour % 12 === 0 ? 12 : hour % 12
  return `${clock}:${String(minute).padStart(2, '0')}${NO_BREAK}${half}`
}

/** "Around 9:00 PM": Android may bring a reminder some minutes late. */
export function aroundTime(time: string): string {
  return `Around ${time}`
}

/** The second line and the badge of Settings › Scan reminders, in each state. `time` is from formatReminderTime(). */
export function scanReminderRow(
  state: ScanReminderRowState,
  time: string
): { subtitle: string; badge: { label: string; tone: BadgeTone } } {
  switch (state) {
    case 'off':
      return { subtitle: 'A notification when a scan is due', badge: { label: 'Off', tone: 'neutral' } }
    case 'after-3-days':
      return {
        subtitle: `After 3 days without a scan, around ${time}`,
        badge: { label: 'On', tone: 'positive' },
      }
    case 'every-day':
      return { subtitle: `Every day, around ${time}`, badge: { label: 'On', tone: 'positive' } }
    case 'blocked':
      return { subtitle: 'Android is blocking Rose’s notifications', badge: { label: 'Blocked', tone: 'warning' } }
    case 'paused':
      return { subtitle: 'Waiting for SMS access', badge: { label: 'Paused', tone: 'neutral' } }
  }
}
