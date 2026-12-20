import { allowSmsAccess } from '@/services/sms-parsing/allow-sms-access'
import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useEffect, useState } from 'react'
import { useMMKVNumber } from 'react-native-mmkv'

const HIDDEN_FOR = 7 * 24 * 60 * 60 * 1000
const MAX_DISMISSALS = 3

/**
 * Home's "Rose isn't reading your bank SMS" banner. "Not now" hides it for 7 days, and for good the third time.
 * SMS access is checked again whenever `now` changes (useToday: on focus, and when the app comes back).
 */
export function useSmsBanner(now: Date) {
  const [granted, setGranted] = useState<boolean>()
  const [dismissedAt = 0, setDismissedAt] = useMMKVNumber(MMKV_KEYS.SMS.BANNER_DISMISSED_AT, storage)
  const [dismissals = 0, setDismissals] = useMMKVNumber(MMKV_KEYS.SMS.BANNER_DISMISS_COUNT, storage)

  useEffect(() => {
    let isCurrent = true
    SMSPermissionService.checkPermission().then((result) => {
      if (isCurrent) setGranted(result.granted)
    })
    return () => {
      isCurrent = false
    }
  }, [now])

  async function allow() {
    setGranted(await allowSmsAccess())
  }

  function dismiss() {
    setDismissedAt(Date.now())
    setDismissals(dismissals + 1)
  }

  const visible = granted === false && dismissals < MAX_DISMISSALS && now.getTime() - dismissedAt >= HIDDEN_FOR

  return { visible, allow, dismiss }
}
