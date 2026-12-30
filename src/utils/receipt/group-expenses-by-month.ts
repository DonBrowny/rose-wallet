import type { ExpenseWithReceipts } from '@/types/receipt'

export interface ReceiptMonth {
  /** "2026-12" */
  key: string
  /** "December 2026" */
  title: string
  expenses: ExpenseWithReceipts[]
}

/** The expenses that have a receipt in months, in the order they come (newest first). */
export function groupExpensesByMonth(expenses: ExpenseWithReceipts[]): ReceiptMonth[] {
  const months = new Map<string, ReceiptMonth>()
  for (const expense of expenses) {
    const { occurredAt } = expense
    const key = `${occurredAt.getFullYear()}-${occurredAt.getMonth() + 1}`
    let month = months.get(key)
    if (!month) {
      const name = occurredAt.toLocaleDateString('en-US', { month: 'long' })
      month = { key, title: `${name} ${occurredAt.getFullYear()}`, expenses: [] }
      months.set(key, month)
    }
    month.expenses.push(expense)
  }
  return [...months.values()]
}
