import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useMMKVNumber } from 'react-native-mmkv'
import { useSmsAccess } from './use-sms-access'

const HIDDEN_FOR = 7 * 24 * 60 * 60 * 1000
const MAX_DISMISSALS = 3

/**
 * Home's "Rose isn't reading your bank SMS" banner. "Not now" hides it for 7 days, and for good the third time.
 * `granted` is whether Rose may read SMS, undefined until it is known: the scan-due banner needs it too (useScanDue).
 */
export function useSmsBanner(now: Date) {
  const { granted, allow } = useSmsAccess(now)
  const [dismissedAt = 0, setDismissedAt] = useMMKVNumber(MMKV_KEYS.SMS.BANNER_DISMISSED_AT, storage)
  const [dismissals = 0, setDismissals] = useMMKVNumber(MMKV_KEYS.SMS.BANNER_DISMISS_COUNT, storage)

  function dismiss() {
    setDismissedAt(Date.now())
    setDismissals(dismissals + 1)
  }

  const visible = granted === false && dismissals < MAX_DISMISSALS && now.getTime() - dismissedAt >= HIDDEN_FOR

  return { visible, granted, allow, dismiss }
}
