// Dev only: the saved settings a device-test seed needs (tools/device-data), from the link
// rosewallet://dev/seed-settings?onboarding=1&gettingStarted=1&budget=60000. Metro hides src/dev and
// src/app/dev from a release build (metro.config.js), so none of this ships. Never import it from app code.
import { MMKV_KEYS } from '@/types/mmkv-keys'

/** The link's parameters, as expo-router gives them. */
export interface SeedSettingsParams {
  onboarding?: string
  gettingStarted?: string
  budget?: string
}

export type SettingWrite = { key: string; value: boolean | number } | { key: string; remove: true }

/** What `tools/device-data` greps the device log for once the settings are saved. */
export const SEED_SETTINGS_LOG = '[seed-settings] applied'

function flag(name: string, value: string): boolean {
  if (value === '1' || value === 'true') return true
  if (value === '0' || value === 'false') return false
  throw new Error(`${name} must be 1 or 0, not "${value}".`)
}

/** The writes a link asks for. Only these keys; a parameter left out is left alone. Throws on a bad value. */
export function seedSettingsWrites({ onboarding, gettingStarted, budget }: SeedSettingsParams): SettingWrite[] {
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
  if (budget === 'none') {
    writes.push({ key: MMKV_KEYS.BUDGET.MONTHLY_BUDGET, remove: true })
  } else if (budget !== undefined) {
    const value = Number(budget)
    if (!Number.isFinite(value) || value <= 0)
      throw new Error(`budget must be a number above 0 or "none", not "${budget}".`)
    writes.push({ key: MMKV_KEYS.BUDGET.MONTHLY_BUDGET, value })
  }
  return writes
}

export interface SettingsStore {
  set: (key: string, value: boolean | number) => void
  remove: (key: string) => boolean
}

export function applySettingWrites(store: SettingsStore, writes: readonly SettingWrite[]): void {
  for (const write of writes) {
    if ('remove' in write) store.remove(write.key)
    else store.set(write.key, write.value)
  }
}
