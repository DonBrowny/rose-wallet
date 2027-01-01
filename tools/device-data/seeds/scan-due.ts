// The standard month, with a last scan five days before the load: Home says "Last scan was 5 days ago" (#291).
import type { Seed } from '../seed-types'
import { standard } from './standard'

export const scanDue: Seed = {
  ...standard,
  name: 'scan-due',
  description: 'The standard month, with the last scan of the inbox five days before the load: a scan is due.',
  settings: { ...standard.settings, lastScanDaysAgo: 5 },
}

/** The same with SMS access off: Home shows the SMS access banner, and not that a scan is due. */
export const scanDueSmsOff: Seed = {
  ...scanDue,
  name: 'scan-due-sms-off',
  description: 'scan-due with SMS access off: the SMS access banner applies, not the scan-due one.',
  smsAccess: false,
}
