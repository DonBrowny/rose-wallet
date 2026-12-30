import { getDrizzleDb } from '@/services/database/db'
import { fetchExpensesWithReceipts } from '@/services/database/transactions-repository'
import type { ExpenseWithReceipts } from '@/types/receipt'
import { useQuery, type QueryClient } from '@tanstack/react-query'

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

/** Reads the list again after a change to an expense or to its receipts. */
export function refreshReceiptsList(queryClient: QueryClient): void {
  const query = queryClient.getQueryCache().find({ queryKey: RECEIPTS_LIST_QUERY_KEY })
  const refresh = () => queryClient.invalidateQueries({ queryKey: RECEIPTS_LIST_QUERY_KEY })
  if (query?.state.fetchStatus === 'fetching' && query.state.data === undefined) {
    // The first read can have started before the change, and invalidateQueries() does not start it again: it takes it for
    // the new one. fetch() gives the read that is under way. One that fails is the screen's to tell.
    query
      .fetch()
      .catch(() => {})
      .then(refresh)
  } else refresh()
}
