// Dev only: what the screen rosewallet://dev/reminders plans and shows (reminders-screen.tsx).
import type { Reminder, TimeOfDay } from '@/types/reminders'

/** The text of every made-up reminder. */
export const TEST_TEXT = 'Made up for a flow'

const TITLES = ['Test reminder one', 'Test reminder two']

/**
 * One or two made-up reminders, the first `seconds` after `now` and the second 3 s after it. Under 10 s from now Android
 * brings an alarm that may come late with no delay of its own, so two of them come in the order they were planned.
 */
export function testReminders(now: number, seconds: number, count: 1 | 2): Reminder[] {
  return TITLES.slice(0, count).map((title, index) => ({
    at: now + (seconds + index * 3) * 1000,
    title,
    text: TEST_TEXT,
  }))
}

/** "Planned: Test reminder one, Test reminder two", or "Planned: nothing". */
export function describePlanned(reminders: readonly Reminder[]): string {
  return `Planned: ${reminders.map((reminder) => reminder.title).join(', ') || 'nothing'}`
}

/** "Picked 21:05", or "Picked nothing" when the picker was closed. */
export function describeTime(time: TimeOfDay | null): string {
  if (!time) return 'Picked nothing'
  const two = (value: number) => String(value).padStart(2, '0')
  return `Picked ${two(time.hour)}:${two(time.minute)}`
}
