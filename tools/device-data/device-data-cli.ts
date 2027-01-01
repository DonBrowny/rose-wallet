// Pure helpers for `pnpm device:data`. No device or file access here, so the specs can cover them.
import { SEED_SETTINGS_LOG } from '@/dev/seed-settings'
import { DB_NAME } from '@/types/constants'
import type { SeedSettings } from './seed-types'

/** Where expo-sqlite keeps `openDatabaseSync(DB_NAME)`, relative to the app's data folder (`run-as` starts there). */
export const DB_DIR = 'files/SQLite'
export const DB_PATH = `${DB_DIR}/${DB_NAME}`

/** The database and the files SQLite keeps beside it. A stale -wal or -shm next to a new database corrupts it. */
export const DB_SIDE_FILES = ['-wal', '-shm', '-journal'].map((suffix) => `${DB_PATH}${suffix}`)

/** The dev-only link that saves a seed's settings (src/app/dev/seed-settings.tsx). */
export function seedSettingsUrl(settings: SeedSettings): string {
  const params = [
    `onboarding=${settings.onboardingCompleted ? 1 : 0}`,
    `gettingStarted=${settings.gettingStartedSeen ? 1 : 0}`,
    // A seed has no messages: what an earlier run scanned says nothing about it.
    'formatsScanned=0',
    // Nor does a share that a flow left unanswered.
    'shared=0',
    // Nor does the last scan of an earlier run, which can make Home say that a scan is due.
    `lastScan=${settings.lastScanDaysAgo === null ? 'none' : (settings.lastScanDaysAgo ?? 0)}`,
    // Nor a Not now on the SMS access banner, which would hide it for seven days.
    'smsBanner=0',
    // Nor Scan reminders that an earlier flow turned on.
    'reminders=0',
    `budget=${settings.monthlyBudget ?? 'none'}`,
    // Whatever theme an earlier flow chose, or left behind when it failed.
    'theme=light',
  ]
  return `rosewallet://dev/seed-settings?${params.join('&')}`
}

/** True once the device log shows the settings route saved them. */
export function settingsApplied(log: string): boolean {
  return log.includes(SEED_SETTINGS_LOG)
}

/** A problem the settings route logged (a bad parameter), or null. */
export function settingsProblem(log: string): string | null {
  const match = /\[seed-settings\] (?!applied)(.+)/.exec(log)
  return match ? match[1].trim() : null
}
