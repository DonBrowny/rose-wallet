/**
 * Whether Rose may notify: allowed; Android will still ask the user; or blocked, which only Android's settings can
 * change. Notifications turned off for Rose, or the channel "Scan reminders" turned off, are blocked too.
 */
export type NotificationState = 'allowed' | 'ask' | 'blocked'

/** A reminder to plan: a notification at a moment, with a title and a text. No amount and no name in either. */
export interface Reminder {
  /** Milliseconds since 1970. Android may bring it late. */
  at: number
  title: string
  text: string
}

/** A time of day, as Android's time picker gives it: 0 to 23 and 0 to 59. */
export interface TimeOfDay {
  hour: number
  minute: number
}
