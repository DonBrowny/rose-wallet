// Dev only: the saved settings a device-test seed needs (tools/device-data), from the link
// rosewallet://dev/seed-settings?onboarding=1&gettingStarted=1&formatsScanned=0&shared=0&lastScan=0&smsBanner=0&reminders=0&budget=60000&theme=light
// (and remindersOffered=<n> for the flows of #294).
// Metro hides src/dev and src/app/dev from a release build (metro.config.js), so none of this ships. Never import it from app
// code.
import { themeNames } from '@/theme/themes'
import { MMKV_KEYS } from '@/types/mmkv-keys'

/** The link's parameters, as expo-router gives them. */
export interface SeedSettingsParams {
  onboarding?: string
  gettingStarted?: string
  /** 0: no scan for message formats was made yet. */
  formatsScanned?: string
  /** 0: no share before this one waits for an answer (untouched-sheet). */
  shared?: string
  /**
   * When the last scan that read the inbox was, in whole days before now, as scanMessages() leaves it: `SMS.LAST_READ_AT`
   * (Home's "Last scan was 5 days ago"). `none`: no scan yet. Either way the Not nows of that banner are forgotten, as a
   * scan forgets them.
   */
  lastScan?: string
  /** 0: forget the Not nows of Home's SMS access banner, which an earlier flow may have tapped. */
  smsBanner?: string
  /**
   * 0: Scan reminders as they start (off, after 3 days, 9:00 PM, never turned on, never offered on a result), whatever an
   * earlier flow chose.
   */
  reminders?: string
  /**
   * How many earlier scans had the line on their result that says reminders exist (#294): made-up starts, 1 to n. A flow
   * then needs only one late scan to reach the limit.
   */
  remindersOffered?: string
  budget?: string
  theme?: string
  /** Which link this is, when the loader sends more than one. It comes back in the log, and saves nothing. */
  link?: string
}

export type SettingWrite = { key: string; value: boolean | number | string } | { key: string; remove: true }

/** What `tools/device-data` greps the device log for once the settings are saved. */
export const SEED_SETTINGS_LOG = '[seed-settings] applied'

/** The line for the device log. `link` is the one of the link. */
export function seedSettingsLogLine(writes: readonly SettingWrite[], link?: string): string {
  return `${SEED_SETTINGS_LOG}${link ? ` link=${link}` : ''} ${JSON.stringify(writes)}`
}

function flag(name: string, value: string): boolean {
  if (value === '1' || value === 'true') return true
  if (value === '0' || value === 'false') return false
  throw new Error(`${name} must be 1 or 0, not "${value}".`)
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The writes a link asks for. Only these keys; a parameter left out is left alone. Throws on a bad value. `now` is the
 * moment a last scan of some days ago counts from.
 */
export function seedSettingsWrites(
  {
    onboarding,
    gettingStarted,
    formatsScanned,
    shared,
    lastScan,
    smsBanner,
    reminders,
    remindersOffered,
    budget,
    theme,
  }: SeedSettingsParams,
  now = Date.now()
): SettingWrite[] {
  const writes: SettingWrite[] = []
  if (onboarding !== undefined) {
    writes.push({ key: MMKV_KEYS.APP.ONBOARDING_COMPLETED, value: flag('onboarding', onboarding) })
  }
  if (gettingStarted !== undefined) {
    const seen = flag('gettingStarted', gettingStarted)
    writes.push({ key: MMKV_KEYS.APP.GETTING_STARTED_SEEN, value: seen })
    // A first tour, whatever "Show the tour again" an earlier run left.
    if (!seen) writes.push({ key: MMKV_KEYS.APP.GETTING_STARTED_SEEN_AT, remove: true })
  }
  if (formatsScanned !== undefined) {
    if (formatsScanned !== '0') throw new Error(`formatsScanned must be 0, not "${formatsScanned}".`)
    writes.push({ key: MMKV_KEYS.PATTERNS.LAST_SCANNED_AT, remove: true })
  }
  if (shared !== undefined) {
    if (shared !== '0') throw new Error(`shared must be 0, not "${shared}".`)
    writes.push({ key: MMKV_KEYS.SHARE.UNANSWERED_AT, remove: true })
  }
  if (lastScan === 'none') {
    writes.push({ key: MMKV_KEYS.SMS.LAST_READ_AT, remove: true })
  } else if (lastScan !== undefined) {
    if (!/^\d+$/.test(lastScan))
      throw new Error(`lastScan must be whole days (0 or more) or "none", not "${lastScan}".`)
    writes.push({ key: MMKV_KEYS.SMS.LAST_READ_AT, value: now - Number(lastScan) * DAY_MS })
  }
  if (lastScan !== undefined) {
    writes.push({ key: MMKV_KEYS.SMS.SCAN_DUE_DISMISSED_AT, remove: true })
    writes.push({ key: MMKV_KEYS.SMS.SCAN_DUE_DISMISS_COUNT, remove: true })
  }
  if (smsBanner !== undefined) {
    if (smsBanner !== '0') throw new Error(`smsBanner must be 0, not "${smsBanner}".`)
    writes.push({ key: MMKV_KEYS.SMS.BANNER_DISMISSED_AT, remove: true })
    writes.push({ key: MMKV_KEYS.SMS.BANNER_DISMISS_COUNT, remove: true })
  }
  if (reminders !== undefined) {
    if (reminders !== '0') throw new Error(`reminders must be 0, not "${reminders}".`)
    writes.push({ key: MMKV_KEYS.REMINDERS.ON, remove: true })
    writes.push({ key: MMKV_KEYS.REMINDERS.RHYTHM, remove: true })
    writes.push({ key: MMKV_KEYS.REMINDERS.TIME, remove: true })
    // Never turned on, and no result of a late scan has said yet that they exist.
    writes.push({ key: MMKV_KEYS.REMINDERS.EVER_ON, remove: true })
    writes.push({ key: MMKV_KEYS.REMINDERS.OFFERED_FOR, remove: true })
  }
  if (remindersOffered !== undefined) {
    if (!/^\d$/.test(remindersOffered)) throw new Error(`remindersOffered must be 0 to 9, not "${remindersOffered}".`)
    const scans = Array.from({ length: Number(remindersOffered) }, (_, i) => i + 1)
    writes.push({ key: MMKV_KEYS.REMINDERS.OFFERED_FOR, value: JSON.stringify(scans) })
  }
  if (budget === 'none') {
    writes.push({ key: MMKV_KEYS.BUDGET.MONTHLY_BUDGET, remove: true })
  } else if (budget !== undefined) {
    const value = Number(budget)
    if (!Number.isFinite(value) || value <= 0)
      throw new Error(`budget must be a number above 0 or "none", not "${budget}".`)
    writes.push({ key: MMKV_KEYS.BUDGET.MONTHLY_BUDGET, value })
  }
  if (theme !== undefined) {
    if (!themeNames.some((name) => name === theme))
      throw new Error(`theme must be one of ${themeNames.join(', ')}, not "${theme}".`)
    writes.push({ key: MMKV_KEYS.APP.THEME, value: theme })
  }
  return writes
}

export interface SettingsStore {
  set: (key: string, value: boolean | number | string) => void
  remove: (key: string) => boolean
}

export function applySettingWrites(store: SettingsStore, writes: readonly SettingWrite[]): void {
  for (const write of writes) {
    if ('remove' in write) store.remove(write.key)
    else store.set(write.key, write.value)
  }
}
