import { getDrizzleDb } from '@/services/database/db'
import { fetchExpensesByMonth } from '@/services/database/transactions-repository'
import { summarizeMonth } from '@/utils/expense/summarize-month'
import { useQuery } from '@tanstack/react-query'

export const EXPENSES_BY_MONTH_QUERY_KEY = 'expenses-by-month'

/** A month's counted expenses, newest first. `month` is 0-11. */
export function useGetExpensesByMonth(year: number, month: number) {
  return useQuery({
    queryKey: [EXPENSES_BY_MONTH_QUERY_KEY, year, month],
    queryFn: () => fetchExpensesByMonth(getDrizzleDb(), year, month),
  })
}

/** Home's numbers for the month `now` is in. */
export function useGetMonthSummary(now: Date) {
  const year = now.getFullYear()
  const month = now.getMonth()
  return useQuery({
    queryKey: [EXPENSES_BY_MONTH_QUERY_KEY, year, month],
    queryFn: () => fetchExpensesByMonth(getDrizzleDb(), year, month),
    select: (expenses) => summarizeMonth(expenses, now),
  })
}
