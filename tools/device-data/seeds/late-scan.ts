// sure-spends with a last scan twelve days before the load (#294): the next scan adds by itself, and its result says
// "Your scan before this one was 12 days ago", with a link to Scan reminders.
import type { Seed } from '../seed-types'
import { sureSpends } from './sure-spends'

export const lateScan: Seed = {
  ...sureSpends,
  name: 'late-scan',
  description: 'sure-spends with the last scan of the inbox twelve days before the load: the next scan is a late one.',
  settings: { ...sureSpends.settings, lastScanDaysAgo: 12 },
}
