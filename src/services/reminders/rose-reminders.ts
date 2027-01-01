import type { ThemeName } from '@/theme/themes'
import type { Reminder, TimeOfDay } from '@/types/reminders'
import { requireOptionalNativeModule } from 'expo'

/** What modules/rose-reminders gives. Its state is a NotificationState: Kotlin gives it as a string. */
export interface RoseReminders {
  isAvailable: () => boolean
  state: () => Promise<string>
  ask: () => Promise<string>
  openSettings: () => Promise<void>
  plan: (reminders: Reminder[], color: string) => Promise<void>
  planned: () => Promise<Reminder[]>
  clear: () => Promise<void>
  openedByReminder: () => Promise<boolean>
  /** In the colours of `theme`: a style of app.plugin.js. A build without that style draws Android's own. */
  pickTime: (hour: number, minute: number, theme: ThemeName) => Promise<TimeOfDay | null>
}

/** Android only, and only in a build made since #292. A spec mocks it with jest.mock() of this file. */
export function nativeReminders(): RoseReminders | null {
  return requireOptionalNativeModule<RoseReminders>('RoseReminders')
}
