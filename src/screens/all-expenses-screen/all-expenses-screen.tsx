import { useGetExpensesByMonth } from '@/hooks/use-get-expenses-by-month'
import { useScanMessages } from '@/hooks/use-scan-messages'
import { useSMSTransactions } from '@/hooks/use-sms-transactions'
import { useToday } from '@/hooks/use-today'
import { useToastInset } from '@/ui/molecules/toast/toast-host'
import { AddExpenseSheet } from '@/ui/organisms/add-expense-sheet/add-expense-sheet'
import { AllExpensesView } from '@/ui/organisms/all-expenses-view/all-expenses-view'
import { monthExpensesTitle } from '@/utils/date/month-expenses-title'
import { groupExpensesByDay } from '@/utils/expense/group-expenses-by-day'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'

/** The month a link asked for (`month` is 0-11), or null when it is missing or not a month. */
export function monthFromParams(params: { year?: string; month?: string }): { year: number; month: number } | null {
  const year = Number(params.year)
  const month = Number(params.month)
  if (!params.year || !params.month || !Number.isInteger(year) || !Number.isInteger(month)) return null
  if (month < 0 || month > 11) return null
  return { year, month }
}

/** All expenses of a month: this month from Home, any month from a link (`?year=2026&month=7`). */
export function AllExpensesScreen() {
  const router = useRouter()
  const now = useToday()
  const params = useLocalSearchParams<{ year?: string; month?: string }>()
  const { year, month } = monthFromParams(params) ?? { year: now.getFullYear(), month: now.getMonth() }
  const expenses = useGetExpensesByMonth(year, month)
  const { data: waiting } = useSMSTransactions()
  const scan = useScanMessages()
  const [adding, setAdding] = useState(false)
  const fabLift = useToastInset()

  function fromSheet(path: '/(shared)/manual-entry' | '/(shared)/add-expense' | '/(shared)/import-statement') {
    setAdding(false)
    router.push(path)
  }

  return (
    <>
      <AllExpensesView
        title={monthExpensesTitle(year, month, now)}
        month={new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long' })}
        current={year === now.getFullYear() && month === now.getMonth()}
        days={expenses.data ? groupExpensesByDay(expenses.data, now) : undefined}
        failed={expenses.isLoadingError}
        onBack={() => router.back()}
        onOpenExpense={(id) => router.push({ pathname: '/(shared)/expense/[id]', params: { id } })}
        onAdd={() => setAdding(true)}
        onRetry={() => expenses.refetch()}
        fabLift={fabLift}
      />
      <AddExpenseSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onTypeExpense={() => fromSheet('/(shared)/manual-entry')}
        onScanMessages={() => {
          scan()
          fromSheet('/(shared)/add-expense')
        }}
        onImportStatement={() => fromSheet('/(shared)/import-statement')}
        waiting={waiting?.length}
      />
    </>
  )
}
