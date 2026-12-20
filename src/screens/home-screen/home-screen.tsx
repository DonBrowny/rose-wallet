import { useGetFavoriteCategories } from '@/hooks/use-categories'
import { useGetMonthSummary } from '@/hooks/use-get-expenses-by-month'
import { useGetRecentExpenses } from '@/hooks/use-get-recent-expenses'
import { useMonthlyBudget } from '@/hooks/use-monthly-budget'
import { useAppStore } from '@/hooks/use-store'
import { useToday } from '@/hooks/use-today'
import { AddExpenseSheet } from '@/ui/organisms/add-expense-sheet/add-expense-sheet'
import { EditBudgetSheet } from '@/ui/organisms/edit-budget-sheet/edit-budget-sheet'
import { HomeView } from '@/ui/organisms/home-view/home-view'
import { monthDays } from '@/utils/date/month-days'
import { useRouter, type Href } from 'expo-router'
import { useState } from 'react'

export function HomeScreen() {
  const router = useRouter()
  const now = useToday()
  const { monthlyBudget, setMonthlyBudget } = useMonthlyBudget()
  const { data: summary } = useGetMonthSummary(now)
  const { data: categories = [] } = useGetFavoriteCategories()
  const { data: recent = [] } = useGetRecentExpenses()
  const openExpense = useAppStore((state) => state.openEditExpenseModal)
  const [sheet, setSheet] = useState<'add' | 'budget' | null>(null)

  const closeSheet = () => setSheet(null)
  const openHistory = () => router.navigate('/(tabs)/analytics')

  function openFromSheet(href: Href) {
    closeSheet()
    router.push(href)
  }

  return (
    <>
      <HomeView
        now={now}
        budget={monthlyBudget}
        summary={summary}
        categories={categories}
        recent={recent}
        onHistory={openHistory}
        onSettings={() => router.navigate('/(tabs)/settings')}
        onEditBudget={() => setSheet('budget')}
        onAllCategories={openHistory}
        onSeeAll={() => router.push('/(shared)/expense-history')}
        onOpenExpense={openExpense}
        onAdd={() => setSheet('add')}
      />
      <AddExpenseSheet
        visible={sheet === 'add'}
        onClose={closeSheet}
        onScanMessages={() => openFromSheet('/(shared)/add-expense')}
        onImportStatement={() => openFromSheet('/(shared)/import-statement')}
      />
      <EditBudgetSheet
        visible={sheet === 'budget'}
        month={now.toLocaleDateString('en-US', { month: 'long' })}
        budget={monthlyBudget}
        spent={summary?.total ?? 0}
        {...monthDays(now)}
        onClose={closeSheet}
        onSave={setMonthlyBudget}
      />
    </>
  )
}
