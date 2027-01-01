import Constants from 'expo-constants'

/**
 * Whether Settings has Scan reminders. Off in a build made with a store profile, by app.config.ts, until #295 takes it
 * out: the row is not there, and the route shows nothing.
 */
export const SCAN_REMINDERS_ON: boolean = Constants.expoConfig?.extra?.scanReminders === true
