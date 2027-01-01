// Pure helpers for `pnpm device:data`. No device or file access here, so the specs can cover them.
import { SEED_SETTINGS_LOG } from '@/dev/seed-settings'
import { DB_NAME } from '@/types/constants'
import type { SeedSettings } from './seed-types'

/** Where expo-sqlite keeps `openDatabaseSync(DB_NAME)`, relative to the app's data folder (`run-as` starts there). */
export const DB_DIR = 'files/SQLite'
export const DB_PATH = `${DB_DIR}/${DB_NAME}`

/** The database and the files SQLite keeps beside it. A stale -wal or -shm next to a new database corrupts it. */
export const DB_SIDE_FILES = ['-wal', '-shm', '-journal'].map((suffix) => `${DB_PATH}${suffix}`)

/** The dev-only link that saves a seed's settings (src/app/dev/seed-settings.tsx). `link` counts the links sent. */
export function seedSettingsUrl(settings: SeedSettings, link: number): string {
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
    `link=${link}`,
  ]
  return `rosewallet://dev/seed-settings?${params.join('&')}`
}

/** React Native writes this once the bundle is there and the app begins to draw. */
const APP_RUNS_LOG = 'Running "main"'

/** The app runs, and the link got no answer: it came a moment too early, before the app listens for links. */
const EARLY_LINK_MS = 2500
/** Nothing says that the app runs, or that the link is lost. */
const SILENCE_MS = 15_000

/**
 * What to do next while the app starts, by the log of its process: send the settings link (again), wait, or go on. A
 * link sent while the bundle loads is lost. The last link has to be answered, not just any: one that is still on its
 * way would take a flow back to Home in the middle of a step.
 */
export function settingsStep(
  log: string,
  { linksSent, sinceStart, sinceLink }: { linksSent: number; sinceStart: number; sinceLink: number }
): 'send' | 'wait' | 'done' {
  const runs = log.includes(APP_RUNS_LOG)
  if (linksSent === 0) return runs || sinceStart >= SILENCE_MS ? 'send' : 'wait'
  if (log.includes(`${SEED_SETTINGS_LOG} link=${linksSent} `)) return 'done'
  // An earlier link was answered, so the app takes links, and the last one comes too.
  const isTooEarly = runs && !log.includes(SEED_SETTINGS_LOG)
  return sinceLink >= (isTooEarly ? EARLY_LINK_MS : SILENCE_MS) ? 'send' : 'wait'
}

/** A problem the settings route logged (a bad parameter), or null. */
export function settingsProblem(log: string): string | null {
  const match = /\[seed-settings\] (?!applied)(.+)/.exec(log)
  return match ? match[1].trim() : null
}
