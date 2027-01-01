import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { scanAgo } from '@/utils/reminder/scan-ago'
import { useMMKVNumber } from 'react-native-mmkv'

const HOUR = 60 * 60 * 1000
/** From when the last scan is due again: 72 hours, so that the count says "3 days ago" from the first moment. */
export const SCAN_DUE_AFTER = 72 * HOUR
/** How long Not now hides it. */
const HIDDEN_FOR = 72 * HOUR
/** The third Not now in a row, with no scan between, hides it until the next scan. */
const MAX_DISMISSALS = 3

/**
 * Home's "Last scan was 5 days ago" (#291). It shows from 72 hours after the last scan that read the inbox
 * (`SMS.LAST_READ_AT`, which only scanMessages() writes, after a good read), only with SMS access on, and never before a
 * first scan. A last scan in the future (a clock set back) is no reason for it. A scan clears its Not nows.
 *
 * `now` is useToday()'s, so it is there when the app comes back after days. `smsGranted` is undefined until known.
 * `ago` is the words of the count, and null while it doesn't show.
 */
export function useScanDue(now: Date, smsGranted: boolean | undefined) {
  // A hook, not a read: a scan that writes it renders Home again, and the banner goes once the inbox is read.
  const [lastReadAt] = useMMKVNumber(MMKV_KEYS.SMS.LAST_READ_AT, storage)
  const [dismissedAt = 0, setDismissedAt] = useMMKVNumber(MMKV_KEYS.SMS.SCAN_DUE_DISMISSED_AT, storage)
  const [dismissals = 0, setDismissals] = useMMKVNumber(MMKV_KEYS.SMS.SCAN_DUE_DISMISS_COUNT, storage)

  // Kept as useToday()'s moment, not the clock's: a Not now is then never later than the `now` it is compared with,
  // and one that is must be of a clock set back since. Three days count from when Home last came to the front.
  function dismiss() {
    setDismissedAt(now.getTime())
    setDismissals(dismissals + 1)
  }

  const visible = isScanDue({ now: now.getTime(), smsGranted, lastReadAt, dismissedAt, dismissals })
  return { ago: visible && lastReadAt !== undefined ? scanAgo(new Date(lastReadAt), now) : null, dismiss }
}

interface ScanDueState {
  now: number
  smsGranted: boolean | undefined
  lastReadAt: number | undefined
  dismissedAt: number
  dismissals: number
}

/** The rule of the banner, as a pure function. */
export function isScanDue({ now, smsGranted, lastReadAt, dismissedAt, dismissals }: ScanDueState): boolean {
  if (smsGranted !== true || lastReadAt === undefined) return false
  if (lastReadAt > now || now - lastReadAt < SCAN_DUE_AFTER) return false
  // A Not now "later" than now is of a clock that was set back since: it has run out, not 72 hours still to go.
  const isPutOff = dismissedAt <= now && now - dismissedAt < HIDDEN_FOR
  return dismissals < MAX_DISMISSALS && !isPutOff
}
