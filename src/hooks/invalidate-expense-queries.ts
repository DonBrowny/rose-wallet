import type { QueryClient } from '@tanstack/react-query'
import {
  EARLIEST_EXPENSE_QUERY_KEY,
  EXPENSES_BY_MONTH_QUERY_KEY,
  MONTH_TOTAL_QUERY_KEY,
} from './use-get-expenses-by-month'
import { RECENT_EXPENSES_QUERY_KEY } from './use-get-recent-expenses'
import { GETTING_STARTED_TRANSACTIONS_QUERY_KEY } from './use-getting-started'

/** Refetch every expense list and total, after a change that touches many transactions. */
export function invalidateExpenseQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: [MONTH_TOTAL_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: [EXPENSES_BY_MONTH_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: [EARLIEST_EXPENSE_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: RECENT_EXPENSES_QUERY_KEY })
  queryClient.invalidateQueries({ queryKey: [GETTING_STARTED_TRANSACTIONS_QUERY_KEY] })
}
