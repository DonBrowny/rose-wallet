import Constants from 'expo-constants'

/**
 * Whether an expense can have receipts. Off in a build made with a store profile, by app.config.ts, until #257 takes it
 * out. Nothing of them shows or runs then.
 */
export const RECEIPTS_ON: boolean = Constants.expoConfig?.extra?.receipts === true
