import type { QueryClient } from '@tanstack/react-query'
import { refreshQueries } from './refresh-queries'
import { EXPENSE_RECEIPTS_QUERY_KEY } from './use-expense-receipts'
import { EXPENSE_SCREENSHOT_QUERY_KEY } from './use-expense-screenshot'
import { EXPENSE_DETAIL_QUERY_KEY } from './use-get-expense-detail'
import { CATEGORY_USAGE_QUERY_KEY } from './use-category-usage'
import { CATEGORY_TOTALS_QUERY_KEY } from './use-get-category-totals'
import { EXPENSES_BY_MONTH_QUERY_KEY } from './use-get-expenses-by-month'
import { MONTHLY_TOTALS_QUERY_KEY } from './use-get-monthly-totals'
import { MERCHANT_EXPENSE_COUNT_QUERY_KEY } from './use-merchant-expense-count'
import { RECENT_EXPENSES_QUERY_KEY } from './use-get-recent-expenses'
import { GETTING_STARTED_TRANSACTIONS_QUERY_KEY } from './use-getting-started'
import { MERCHANTS_QUERY_KEY } from './use-merchants'
import { RECEIPTS_LIST_QUERY_KEY } from './use-receipts-list'
import { SCAN_ADDITIONS_QUERY_KEY } from './use-scan-additions'

/**
 * Refetch every expense list, total and open expense, with its screenshot and its receipts, after a change to any
 * transaction, each category's count and last use, each merchant's count, and the list of receipts.
 */
export function invalidateExpenseQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: [EXPENSES_BY_MONTH_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: [CATEGORY_TOTALS_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: CATEGORY_USAGE_QUERY_KEY })
  queryClient.invalidateQueries({ queryKey: [MONTHLY_TOTALS_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: [EXPENSE_DETAIL_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: [EXPENSE_SCREENSHOT_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: [EXPENSE_RECEIPTS_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: [MERCHANT_EXPENSE_COUNT_QUERY_KEY] })
  queryClient.invalidateQueries({ queryKey: RECENT_EXPENSES_QUERY_KEY })
  queryClient.invalidateQueries({ queryKey: [GETTING_STARTED_TRANSACTIONS_QUERY_KEY] })
  refreshQueries(queryClient, SCAN_ADDITIONS_QUERY_KEY)
  queryClient.invalidateQueries({ queryKey: MERCHANTS_QUERY_KEY })
  refreshQueries(queryClient, RECEIPTS_LIST_QUERY_KEY)
}
