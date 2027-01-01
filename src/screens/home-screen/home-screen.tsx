import { useGetFavoriteCategories } from '@/hooks/use-categories'
import { useGetMonthSummary } from '@/hooks/use-get-expenses-by-month'
import { useGetRecentExpenses } from '@/hooks/use-get-recent-expenses'
import { useGettingStarted } from '@/hooks/use-getting-started'
import { useMonthlyBudget } from '@/hooks/use-monthly-budget'
import { useScanDue } from '@/hooks/use-scan-due'
import { useScanMessages } from '@/hooks/use-scan-messages'
import { useSmsBanner } from '@/hooks/use-sms-banner'
import { useSMSTransactions } from '@/hooks/use-sms-transactions'
import { useToday } from '@/hooks/use-today'
import { useUnsavedPayments } from '@/hooks/use-unsaved-payments'
import { endTour, showTip, useTourStore } from '@/hooks/use-tour-store'
import { useToastInset } from '@/ui/molecules/toast/toast-host'
import { AddExpenseSheet } from '@/ui/organisms/add-expense-sheet/add-expense-sheet'
import { EditBudgetSheet } from '@/ui/organisms/edit-budget-sheet/edit-budget-sheet'
import { HomeView } from '@/ui/organisms/home-view/home-view'
import { monthDays } from '@/utils/date/month-days'
import { useIsFocused, useRouter } from 'expo-router'
import { useState } from 'react'

export function HomeScreen() {
  const router = useRouter()
  const now = useToday()
  const { monthlyBudget, setMonthlyBudget } = useMonthlyBudget()
  const summary = useGetMonthSummary(now)
  const categories = useGetFavoriteCategories()
  const recent = useGetRecentExpenses()
  const smsBanner = useSmsBanner(now)
  const scanDue = useScanDue(now, smsBanner.granted)
  const { data: waiting } = useSMSTransactions()
  const scan = useScanMessages()
  const gettingStarted = useGettingStarted()
  // Home stays under the screens opened from it: its tip shows, and takes Android's Back, only on top.
  const isFocused = useIsFocused()
  const isTipShown = useTourStore(({ tip }) => tip === 'add') && isFocused
  const [sheet, setSheet] = useState<'add' | 'budget' | null>(null)
  const fabLift = useToastInset()

  const closeSheet = () => setSheet(null)
  const queries = [summary, categories, recent]
  const isLoaded = queries.every((query) => query.data !== undefined)
  const failed = queries.some((query) => query.isLoadingError)
  const unsaved = useUnsavedPayments(now, isLoaded && !failed)

  const typeExpense = () => router.push('/(shared)/manual-entry')
  const importStatement = () => router.push('/(shared)/import-statement')

  function scanMessages() {
    scan()
    router.push('/(shared)/add-expense')
  }

  function startFormats() {
    showTip('formats')
    router.push('/(shared)/patterns')
  }

  function retry() {
    for (const query of queries) if (query.isError) query.refetch()
  }

  function openFromSheet(open: () => void) {
    closeSheet()
    open()
  }

  return (
    <>
      <HomeView
        now={now}
        budget={monthlyBudget}
        summary={isLoaded ? summary.data : undefined}
        failed={failed}
        categories={categories.data ?? []}
        recent={recent.data ?? []}
        unsavedPayments={unsaved.payments}
        smsOff={smsBanner.visible}
        scanDue={scanDue.ago ? { ago: scanDue.ago, onScan: scanMessages, onLater: scanDue.dismiss } : undefined}
        gettingStarted={
          gettingStarted.progress && {
            ...gettingStarted.progress,
            onStartFormats: startFormats,
            onStartExpenses: () => showTip('add'),
            onSkip: gettingStarted.dismiss,
            onClose: gettingStarted.dismiss,
          }
        }
        tour={isTipShown ? { onEnd: endTour } : undefined}
        onHistory={() => router.push('/(shared)/history')}
        onSettings={() => router.push('/(shared)/settings')}
        onEditBudget={() => setSheet('budget')}
        onAllCategories={() => router.push('/(shared)/categories')}
        onSeeAll={() => router.push('/(shared)/expenses')}
        onOpenExpense={(id) => router.push({ pathname: '/(shared)/expense/[id]', params: { id } })}
        onAdd={() => setSheet('add')}
        onRetry={retry}
        onCloseUnsaved={unsaved.close}
        onAllowSms={smsBanner.allow}
        onDismissSms={smsBanner.dismiss}
        onScanMessages={scanMessages}
        onTypeExpense={typeExpense}
        onImportStatement={importStatement}
        fabLift={fabLift}
      />
      <AddExpenseSheet
        visible={sheet === 'add'}
        onClose={closeSheet}
        onTypeExpense={() => openFromSheet(typeExpense)}
        onScanMessages={() => openFromSheet(scanMessages)}
        onImportStatement={() => openFromSheet(importStatement)}
        waiting={waiting?.length}
      />
      <EditBudgetSheet
        visible={sheet === 'budget'}
        month={now.toLocaleDateString('en-US', { month: 'long' })}
        budget={monthlyBudget}
        spent={summary.data?.total ?? 0}
        {...monthDays(now)}
        onClose={closeSheet}
        onSave={setMonthlyBudget}
      />
    </>
  )
}
