import { getDrizzleDb } from '@/services/database/db'
import { setMerchantCategory } from '@/services/database/merchant-category-groups-repository'
import { findMerchantByName, getOrCreateMerchantIdByName } from '@/services/database/merchants-repository'
import { updateTransaction } from '@/services/database/transactions-repository'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

export interface UpdateExpenseParams {
  id: number
  amount: number
  /** Null for a typed expense with no name. */
  merchantName: string | null
  /** Find the merchant whatever its capitals, as New expense does. */
  ignoreCase: boolean
  /** Null for an expense that stays uncategorized. */
  categoryId: number | null
  /** Also move the merchant's other expenses to the category, and file its new ones under it. */
  allFromMerchant: boolean
}

async function merchantIdFor(name: string, ignoreCase: boolean): Promise<number> {
  const found = ignoreCase ? await findMerchantByName(getDrizzleDb(), name) : null
  return found?.id ?? getOrCreateMerchantIdByName(getDrizzleDb(), name)
}

export async function updateExpenseWithNames(params: UpdateExpenseParams) {
  const { id, amount, merchantName, ignoreCase, categoryId, allFromMerchant } = params

  const merchantId = merchantName === null ? null : await merchantIdFor(merchantName || UNKNOWN_MERCHANT, ignoreCase)
  await updateTransaction(getDrizzleDb(), { id, amount, merchantId, categoryId })
  if (allFromMerchant && merchantId !== null && categoryId !== null)
    await setMerchantCategory(getDrizzleDb(), merchantId, categoryId, { moveAll: true })
}

export function useUpdateExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateExpenseWithNames,
    onSuccess: () => invalidateExpenseQueries(queryClient),
  })
}
