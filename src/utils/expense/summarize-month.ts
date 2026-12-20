import type { Expense } from '@/types/expense'
import { getDateKey } from '@/utils/date/get-date-key'

export interface MonthSummary {
  total: number
  count: number
  today: number
  categoryTotals: Record<string, number>
}

/** A month's expenses added up: in all, for today and for each category name. */
export function summarizeMonth(expenses: Expense[], now: Date): MonthSummary {
  const summary: MonthSummary = { total: 0, count: expenses.length, today: 0, categoryTotals: {} }
  const todayKey = getDateKey(now)

  for (const { amount, categoryName, occurredAt } of expenses) {
    summary.total += amount
    summary.categoryTotals[categoryName] = (summary.categoryTotals[categoryName] ?? 0) + amount
    if (getDateKey(occurredAt) === todayKey) summary.today += amount
  }

  return summary
}
