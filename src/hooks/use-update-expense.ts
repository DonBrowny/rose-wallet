import { getDrizzleDb } from '@/services/database/db'
import { setMerchantCategory } from '@/services/database/merchant-category-groups-repository'
import { getOrCreateMerchantIdByName } from '@/services/database/merchants-repository'
import { updateTransaction } from '@/services/database/transactions-repository'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

export interface UpdateExpenseParams {
  id: number
  amount: number
  merchantName: string
  /** Null for an expense that stays uncategorized. */
  categoryId: number | null
  /** Also move the merchant's other expenses to the category, and file its new ones under it. */
  allFromMerchant: boolean
}

export async function updateExpenseWithNames(params: UpdateExpenseParams) {
  const { id, amount, merchantName, categoryId, allFromMerchant } = params

  const merchantId = await getOrCreateMerchantIdByName(getDrizzleDb(), merchantName || 'Unknown')
  await updateTransaction(getDrizzleDb(), { id, amount, merchantId, categoryId })
  if (allFromMerchant && categoryId !== null)
    await setMerchantCategory(getDrizzleDb(), merchantId, categoryId, { moveAll: true })
}

export function useUpdateExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateExpenseWithNames,
    onSuccess: () => invalidateExpenseQueries(queryClient),
  })
}
