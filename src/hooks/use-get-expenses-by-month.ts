import { getDrizzleDb } from '@/services/database/db'
import {
  fetchEarliestExpenseDate,
  fetchExpensesByMonth,
  getExpenseStats,
} from '@/services/database/transactions-repository'
import type { Expense, ExpenseMonthStats } from '@/types/expense'
import { getMonthRange } from '@/utils/date/get-month-range'
import { GroupedExpenseItem, groupExpensesByDate } from '@/utils/expense/group-expenses-by-date'
import { summarizeMonth } from '@/utils/expense/summarize-month'
import { useQuery } from '@tanstack/react-query'

export const EXPENSES_BY_MONTH_QUERY_KEY = 'expenses-by-month'
export const MONTH_TOTAL_QUERY_KEY = 'month-total'
export const EARLIEST_EXPENSE_QUERY_KEY = 'earliest-expense'

export interface MonthExpensesData {
  groupedItems: GroupedExpenseItem[]
  totalAmount: number
  count: number
}

function transformExpenses(expenses: Expense[]): MonthExpensesData {
  return {
    groupedItems: groupExpensesByDate(expenses),
    totalAmount: expenses.reduce((sum, e) => sum + e.amount, 0),
    count: expenses.length,
  }
}

export function useGetExpensesByMonth(year: number, month: number) {
  return useQuery({
    queryKey: [EXPENSES_BY_MONTH_QUERY_KEY, year, month],
    queryFn: () => fetchExpensesByMonth(getDrizzleDb(), year, month),
    select: transformExpenses,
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

export function useGetMonthTotal(year: number, month: number) {
  const { start, end } = getMonthRange(year, month)
  return useQuery<ExpenseMonthStats>({
    queryKey: [MONTH_TOTAL_QUERY_KEY, year, month],
    queryFn: () => getExpenseStats(getDrizzleDb(), { filter: { startDate: start, endDate: end } }),
  })
}

/** When the earliest expense happened, so the month picker can start there. */
export function useGetEarliestExpenseDate() {
  return useQuery<Date | null>({
    queryKey: [EARLIEST_EXPENSE_QUERY_KEY],
    queryFn: () => fetchEarliestExpenseDate(getDrizzleDb()),
  })
}
