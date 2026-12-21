import { getDrizzleDb } from '@/services/database/db'
import { fetchMonthlyTotals } from '@/services/database/transactions-repository'
import { HISTORY_MONTHS } from '@/utils/expense/month-history'
import { useQuery } from '@tanstack/react-query'

export const MONTHLY_TOTALS_QUERY_KEY = 'monthly-totals'

/** The totals of the last six months, oldest first, up to the month `now` is in. */
export function useGetMonthlyTotals(now: Date) {
  return useQuery({
    queryKey: [MONTHLY_TOTALS_QUERY_KEY, now.getFullYear(), now.getMonth()],
    queryFn: () => fetchMonthlyTotals(getDrizzleDb(), now, HISTORY_MONTHS),
  })
}
