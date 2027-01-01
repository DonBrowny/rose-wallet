// For a spec of code that plans reminders: jest.mock('@/services/reminders/rose-reminders') uses this file. A phone on
// which Rose may notify, with nothing planned, until the spec says something else: change `fakePhone`, or a function
// of `fakeReminders`. Call resetFakeReminders() in a beforeEach.
import type { RoseReminders } from '@/services/reminders/rose-reminders'
import type { ThemeName } from '@/theme/themes'
import type { NotificationState, Reminder, TimeOfDay } from '@/types/reminders'

export const fakePhone = {
  /** Whether the build declares the notification permission. */
  isAvailable: true,
  state: 'allowed' as NotificationState,
  /** What Android's question gives: the state after the answer. */
  answer: 'allowed' as NotificationState,
  planned: [] as Reminder[],
  color: undefined as string | undefined,
  /** The reminder in the shade. */
  shown: undefined as Reminder | undefined,
  openedByReminder: false,
  /** What the time picker gives: null is closed. */
  picked: null as TimeOfDay | null,
}

function freshPhone(): typeof fakePhone {
  return {
    isAvailable: true,
    state: 'allowed',
    answer: 'allowed',
    planned: [],
    color: undefined,
    shown: undefined,
    openedByReminder: false,
    picked: null,
  }
}

export const fakeReminders = {
  isAvailable: jest.fn(() => fakePhone.isAvailable),
  state: jest.fn(async () => fakePhone.state),
  ask: jest.fn(async () => {
    if (fakePhone.state === 'ask') fakePhone.state = fakePhone.answer
    return fakePhone.state
  }),
  openSettings: jest.fn(async () => {}),
  plan: jest.fn(async (reminders: Reminder[], color: string) => {
    fakePhone.planned = [...reminders].sort((a, b) => a.at - b.at)
    fakePhone.color = color
  }),
  planned: jest.fn(async () => fakePhone.planned),
  clear: jest.fn(async () => {
    fakePhone.planned = []
    fakePhone.shown = undefined
  }),
  openedByReminder: jest.fn(async () => {
    const opened = fakePhone.openedByReminder
    fakePhone.openedByReminder = false
    return opened
  }),
  pickTime: jest.fn(async (_hour: number, _minute: number, _theme: ThemeName) => fakePhone.picked),
} satisfies RoseReminders

/** Shows what has come by `now`, as Android would: the last of them is the one in the shade, in place of the others. */
export function passTime(now: number): void {
  const due = fakePhone.planned.filter((reminder) => reminder.at <= now)
  if (!due.length) return
  fakePhone.shown = due[due.length - 1]
  fakePhone.planned = fakePhone.planned.filter((reminder) => reminder.at > now)
}

export function resetFakeReminders(): void {
  Object.assign(fakePhone, freshPhone())
  for (const fn of Object.values(fakeReminders)) fn.mockClear()
}

export const nativeReminders = jest.fn<RoseReminders | null, []>(() => fakeReminders)
