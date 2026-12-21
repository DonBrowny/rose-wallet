import { useGetFavoriteCategories } from '@/hooks/use-categories'
import { useGetMonthSummary } from '@/hooks/use-get-expenses-by-month'
import { useGetRecentExpenses } from '@/hooks/use-get-recent-expenses'
import { useMonthlyBudget } from '@/hooks/use-monthly-budget'
import { useSmsBanner } from '@/hooks/use-sms-banner'
import { useSMSTransactions } from '@/hooks/use-sms-transactions'
import { useToday } from '@/hooks/use-today'
import { useToastInset } from '@/ui/molecules/toast/toast-host'
import { AddExpenseSheet } from '@/ui/organisms/add-expense-sheet/add-expense-sheet'
import { EditBudgetSheet } from '@/ui/organisms/edit-budget-sheet/edit-budget-sheet'
import { HomeView } from '@/ui/organisms/home-view/home-view'
import { monthDays } from '@/utils/date/month-days'
import { useRouter } from 'expo-router'
import { useState } from 'react'

export function HomeScreen() {
  const router = useRouter()
  const now = useToday()
  const { monthlyBudget, setMonthlyBudget } = useMonthlyBudget()
  const summary = useGetMonthSummary(now)
  const categories = useGetFavoriteCategories()
  const recent = useGetRecentExpenses()
  const smsBanner = useSmsBanner(now)
  const toReview = useSMSTransactions(now)
  const [sheet, setSheet] = useState<'add' | 'budget' | null>(null)
  const fabLift = useToastInset()

  const closeSheet = () => setSheet(null)
  const queries = [summary, categories, recent]
  const isLoaded = queries.every((query) => query.data !== undefined)

  const typeExpense = () => router.push('/(shared)/manual-entry')
  const scanMessages = () => router.push('/(shared)/add-expense')
  const importStatement = () => router.push('/(shared)/import-statement')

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
        failed={queries.some((query) => query.isLoadingError)}
        categories={categories.data ?? []}
        recent={recent.data ?? []}
        smsOff={smsBanner.visible}
        toReview={toReview.data?.length}
        onHistory={() => router.push('/(shared)/history')}
        onSettings={() => router.navigate('/(tabs)/settings')}
        onEditBudget={() => setSheet('budget')}
        onAllCategories={() => router.push('/(shared)/categories')}
        onSeeAll={() => router.push('/(shared)/expenses')}
        onOpenExpense={(id) => router.push({ pathname: '/(shared)/expense/[id]', params: { id } })}
        onAdd={() => setSheet('add')}
        onRetry={retry}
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
