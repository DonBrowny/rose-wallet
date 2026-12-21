import type { Expense } from '@/types/expense'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { getDateKey } from '@/utils/date/get-date-key'

export interface ExpenseDay {
  /** The day, as a key: "2026-8-18". */
  key: string
  /** "Today", "Yesterday", "Mon, 18 Aug". */
  title: string
  total: number
  expenses: Expense[]
}

/** Expenses in days, in the order they come (newest first), with each day's total. */
export function groupExpensesByDay(expenses: Expense[], now: Date): ExpenseDay[] {
  const days = new Map<string, ExpenseDay>()
  for (const expense of expenses) {
    const key = getDateKey(expense.occurredAt)
    let day = days.get(key)
    if (!day) {
      day = { key, title: formatExpenseDay(expense.occurredAt, now, false), total: 0, expenses: [] }
      days.set(key, day)
    }
    day.total += expense.amount
    day.expenses.push(expense)
  }
  return [...days.values()]
}
