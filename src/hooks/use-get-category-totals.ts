import { getDrizzleDb } from '@/services/database/db'
import { fetchCategoryTotals } from '@/services/database/transactions-repository'
import { useQuery } from '@tanstack/react-query'

export const CATEGORY_TOTALS_QUERY_KEY = 'category-totals'

/** What was spent in each category in the month `now` is in, the largest first. */
export function useGetCategoryTotals(now: Date) {
  const year = now.getFullYear()
  const month = now.getMonth()
  return useQuery({
    queryKey: [CATEGORY_TOTALS_QUERY_KEY, year, month],
    queryFn: () => fetchCategoryTotals(getDrizzleDb(), year, month),
  })
}
