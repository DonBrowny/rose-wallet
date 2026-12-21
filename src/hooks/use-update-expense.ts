import { getOrCreateCategoryIdByName } from '@/services/database/category-names-repository'
import { getDrizzleDb } from '@/services/database/db'
import { ensureMerchantCategoryGroup } from '@/services/database/merchant-category-groups-repository'
import { getOrCreateMerchantIdByName } from '@/services/database/merchants-repository'
import { updateTransaction } from '@/services/database/transactions-repository'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

interface UpdateExpenseParams {
  id: number
  amount: number
  merchantName: string
  categoryName: string
}

async function updateExpenseWithNames(params: UpdateExpenseParams) {
  const { id, amount, merchantName, categoryName } = params

  const merchantId = await getOrCreateMerchantIdByName(getDrizzleDb(), merchantName || 'Unknown')
  const categoryId = await getOrCreateCategoryIdByName(getDrizzleDb(), categoryName || 'Other')

  await updateTransaction(getDrizzleDb(), {
    id,
    amount,
    merchantId,
    categoryId,
  })

  await ensureMerchantCategoryGroup(getDrizzleDb(), merchantId, categoryId)
}

export function useUpdateExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateExpenseWithNames,
    onSuccess: () => invalidateExpenseQueries(queryClient),
  })
}
