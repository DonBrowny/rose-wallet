import { planScanReminders } from '@/services/reminders/plan-scan-reminders'
import { wasOpenedByReminder } from '@/services/reminders/reminders'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { SCAN_REMINDERS_ON } from '@/utils/reminder/scan-reminders-on'
import { useRootNavigationState, useRouter } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useScanMessages } from './use-scan-messages'

/**
 * What Rose does for its scan reminders each time it starts and comes to the front (#294): it plans them again, and when
 * a tap on its own reminder opened it, it scans and opens the review, as Scan SMS on Home does. Only that tap scans: a
 * link, another app's intent or the icon never does (the module knows the tap by its token). In the main window, once
 * the database is ready and the screens can be opened.
 */
export function useReminderStart(): void {
  const router = useRouter()
  const scan = useScanMessages()
  const isNavigationReady = useRootNavigationState()?.key !== undefined
  useEffect(() => {
    if (!isNavigationReady) return
    function atFront() {
      if (SCAN_REMINDERS_ON) {
        planScanReminders().catch((error) => console.warn('Scan reminders were not planned', error))
      }
      wasOpenedByReminder()
        .then((opened) => {
          // No reminder comes before a first scan, and so none before onboarding is done.
          if (!opened || storage.getBoolean(MMKV_KEYS.APP.ONBOARDING_COMPLETED) !== true) return
          scan()
          router.navigate('/(shared)/add-expense')
        })
        .catch((error) => console.warn('Whether a reminder opened Rose is not known', error))
    }
    atFront()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') atFront()
    })
    return () => subscription.remove()
  }, [isNavigationReady, router, scan])
}
