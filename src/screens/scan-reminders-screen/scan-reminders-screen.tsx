import { useScanReminders } from '@/hooks/use-scan-reminders'
import { useSmsAccess } from '@/hooks/use-sms-access'
import { useToday } from '@/hooks/use-today'
import { openNotificationSettings } from '@/services/reminders/reminders'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { NOT_ALLOWED_TOAST, ScanRemindersView } from '@/ui/organisms/scan-reminders-view/scan-reminders-view'
import { SCAN_REMINDERS_ON } from '@/utils/reminder/scan-reminders-on'
import { useRouter } from 'expo-router'

/** Settings › Scan reminders (route `settings/reminders`). Nothing in a build without them (SCAN_REMINDERS_ON). */
export function ScanRemindersScreen() {
  if (!SCAN_REMINDERS_ON) return null
  return <ScanReminders />
}

function warn(what: string) {
  return (error: unknown) => console.warn(what, error)
}

function ScanReminders() {
  const router = useRouter()
  const now = useToday()
  const sms = useSmsAccess(now)
  const reminders = useScanReminders(now, sms.granted)

  async function switchTo(on: boolean) {
    if (!on) {
      reminders.turnOff()
      return
    }
    if ((await reminders.turnOn()) === 'not-allowed') showToast(NOT_ALLOWED_TOAST)
  }

  // Where Android would still ask (notifications reset for Rose since), its question does what its settings do.
  async function allowNotifications() {
    if (reminders.notify === 'ask') await reminders.askAgain()
    else await openNotificationSettings()
  }

  return (
    <ScanRemindersView
      on={reminders.on}
      rhythm={reminders.rhythm}
      time={reminders.timeText}
      blocked={reminders.blocked}
      // Not known yet: no obstacle, so the switch does not flash greyed.
      smsAccess={sms.granted !== false}
      onBack={() => router.back()}
      onSwitch={(on) => switchTo(on).catch(warn('Scan reminders were not switched'))}
      onRhythm={reminders.chooseRhythm}
      onTime={() => reminders.chooseTime().catch(warn('No time was picked'))}
      onOpenAndroidSettings={() => allowNotifications().catch(warn('Android settings did not open'))}
      onAllowSms={() => sms.allow().catch(warn('SMS access was not asked'))}
    />
  )
}
