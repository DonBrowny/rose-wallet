import { getDrizzleDb } from '@/services/database/db'
import { getMerchantSetting } from '@/services/database/merchants-repository'
import { countMerchantExpenses } from '@/services/database/transactions-repository'
import { useQuery } from '@tanstack/react-query'

export const MERCHANT_EXPENSE_COUNT_QUERY_KEY = 'merchant-expense-count'

/**
 * How many other expenses the merchant has, besides the expense `exceptId`, and what the user set for its new ones; off
 * while merchantId is null.
 */
export function useMerchantExpenseCount(merchantId: number | null, exceptId: number) {
  return useQuery({
    queryKey: [MERCHANT_EXPENSE_COUNT_QUERY_KEY, merchantId, exceptId],
    queryFn: async () => ({
      count: await countMerchantExpenses(getDrizzleDb(), merchantId as number, exceptId),
      setting: await getMerchantSetting(getDrizzleDb(), merchantId as number),
    }),
    enabled: merchantId !== null,
  })
}
