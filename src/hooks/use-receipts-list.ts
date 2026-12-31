import { getDrizzleDb } from '@/services/database/db'
import { fetchExpensesWithReceipts } from '@/services/database/transactions-repository'
import type { ExpenseWithReceipts } from '@/types/receipt'
import { useQuery } from '@tanstack/react-query'

export const RECEIPTS_LIST_QUERY_KEY = ['receipts-list'] as const

const receiptsListQuery = {
  queryKey: RECEIPTS_LIST_QUERY_KEY,
  queryFn: () => fetchExpensesWithReceipts(getDrizzleDb()),
  staleTime: 0,
}

/** Every expense that has a receipt, whatever its age, the latest first. No file is read for it. */
export function useReceiptsList() {
  return useQuery(receiptsListQuery)
}

const countOf = (expenses: ExpenseWithReceipts[]) => expenses.reduce((sum, { receiptCount }) => sum + receiptCount, 0)

/** How many receipts there are in all: those of the list, so that Settings and the list always agree. */
export function useReceiptCount() {
  return useQuery({ ...receiptsListQuery, select: countOf })
}
