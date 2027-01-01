// The empty seed as after onboarding, before any scan (#281): the first Scan SMS reads one month of the inbox, and the
// first scan on Message formats 60 days. For the time of a first scan (`scan-first-time.yaml`).
import type { Seed } from '../seed-types'
import { empty } from './empty'

export const neverScanned: Seed = {
  ...empty,
  name: 'never-scanned',
  description: 'The empty seed that has never scanned: a first scan reads a month of the inbox.',
  settings: { ...empty.settings, lastScanDaysAgo: null },
}
