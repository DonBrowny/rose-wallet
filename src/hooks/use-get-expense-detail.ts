import { getDrizzleDb } from '@/services/database/db'
import { fetchExpenseDetail } from '@/services/database/transactions-repository'
import { useQuery } from '@tanstack/react-query'

export const EXPENSE_DETAIL_QUERY_KEY = 'expense-detail'

/** One expense with its month's total; null once it is deleted. */
export function useGetExpenseDetail(id: number) {
  return useQuery({
    queryKey: [EXPENSE_DETAIL_QUERY_KEY, id],
    queryFn: () => fetchExpenseDetail(getDrizzleDb(), id),
    enabled: Number.isInteger(id),
  })
}
