import { PATTERN_STATUS } from '@/db/schema'
import { useGetFavoriteCategories } from '@/hooks/use-categories'
import { useGetMonthSummary } from '@/hooks/use-get-expenses-by-month'
import { restartGettingStarted } from '@/hooks/use-getting-started'
import { useMessageFormats } from '@/hooks/use-message-formats'
import { useMonthlyBudget } from '@/hooks/use-monthly-budget'
import { useReceiptCount } from '@/hooks/use-receipts-list'
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus'
import { useScanReminders } from '@/hooks/use-scan-reminders'
import { useSmsAccess } from '@/hooks/use-sms-access'
import { useStatementImports } from '@/hooks/use-statement-imports'
import { useThemeSetting } from '@/hooks/use-theme-setting'
import { useToday } from '@/hooks/use-today'
import { clearReminders } from '@/services/reminders/reminders'
import { resetApp } from '@/services/reset-app-service'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { EditBudgetSheet } from '@/ui/organisms/edit-budget-sheet/edit-budget-sheet'
import { SettingsView } from '@/ui/organisms/settings-view/settings-view'
import { monthDays } from '@/utils/date/month-days'
import { SCAN_REMINDERS_ON } from '@/utils/reminder/scan-reminders-on'
import { reloadAppAsync } from 'expo'
import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking } from 'react-native'

/** How long Reset app waits for the reminders to be cleared before it starts the app again. */
const CLEAR_WAITS_FOR = 2000

export function SettingsScreen() {
  const router = useRouter()
  const now = useToday()
  const { theme, setTheme } = useThemeSetting()
  const { monthlyBudget, setMonthlyBudget } = useMonthlyBudget()
  const summary = useGetMonthSummary(now)
  const strip = useGetFavoriteCategories()
  const formats = useMessageFormats()
  const imports = useStatementImports()
  const receiptCount = useReceiptCount()
  const sms = useSmsAccess(now)
  const reminders = useScanReminders(now, sms.granted)
  const [open, setOpen] = useState<'budget' | 'reset' | null>(null)
  useRefetchOnFocus(formats.refetch)
  useRefetchOnFocus(imports.refetch)

  const close = () => setOpen(null)

  function manageSms() {
    if (sms.granted) Linking.openSettings()
    else sms.allow()
  }

  // Opened on top of Settings, so Back comes back here. The first-run flag stays set: Home under the stack reads it
  // when it is focused, and would send the user straight back into onboarding.
  function showOnboarding() {
    router.push('/onboarding')
  }

  // The card is on Home, so that is where it goes.
  function showTour() {
    restartGettingStarted()
    router.dismissTo('/')
  }

  async function reset() {
    try {
      resetApp()
    } catch {
      close()
      showToast({ message: 'Couldn’t reset the app. Try again.', tone: 'warning' })
      return
    }
    // Reminders were forgotten with the rest of the settings: none that was planned may come. A native call that never
    // ends must not keep the app from starting again, so it waits a short time at most.
    await Promise.race([
      clearReminders().catch((error) => console.warn('Scan reminders were not cleared', error)),
      new Promise((resolve) => setTimeout(resolve, CLEAR_WAITS_FOR)),
    ])
    // A fresh start: with no data, the app opens on onboarding.
    reloadAppAsync('Reset app data')
  }

  return (
    <>
      <SettingsView
        theme={theme}
        budget={monthlyBudget}
        homeStripCount={strip.data?.length}
        formatsToReview={formats.data?.filter((format) => format.status === PATTERN_STATUS.NeedsReview).length}
        smsAccess={sms.granted}
        pastImports={imports.data?.length}
        receiptCount={receiptCount.data}
        scanReminders={
          SCAN_REMINDERS_ON
            ? {
                state: reminders.rowState,
                time: reminders.timeText,
                onPress: () => router.push('/(shared)/settings/reminders'),
              }
            : undefined
        }
        version={Constants.expoConfig?.version ?? ''}
        resetOpen={open === 'reset'}
        onBack={() => router.back()}
        onTheme={setTheme}
        onBudget={() => setOpen('budget')}
        onCategories={() => router.push('/(shared)/settings/categories')}
        onMerchants={() => router.push('/(shared)/settings/merchants')}
        onReceipts={() => router.push('/(shared)/settings/receipts')}
        onMessageFormats={() => router.push('/(shared)/patterns')}
        onSmsAccess={manageSms}
        onImport={() => router.push('/(shared)/import-statement')}
        onTemplates={() => router.push('/(shared)/statement-templates')}
        onPastImports={() => router.push('/(shared)/statement-imports')}
        onOnboarding={showOnboarding}
        onTour={showTour}
        onAbout={() => router.push('/(shared)/settings/about')}
        onReset={() => setOpen('reset')}
        onCloseReset={close}
        onConfirmReset={reset}
      />
      <EditBudgetSheet
        visible={open === 'budget'}
        month={now.toLocaleDateString('en-US', { month: 'long' })}
        budget={monthlyBudget}
        spent={summary.data?.total ?? 0}
        {...monthDays(now)}
        onClose={close}
        onSave={setMonthlyBudget}
      />
    </>
  )
}
