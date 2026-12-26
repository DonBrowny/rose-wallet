import { getDrizzleDb } from '@/services/database/db'
import { findMerchantByAnyName } from '@/services/database/merchant-aliases-repository'
import { setMerchantCategory } from '@/services/database/merchant-category-groups-repository'
import { getOrCreateMerchantIdByName } from '@/services/database/merchants-repository'
import { updateTransaction } from '@/services/database/transactions-repository'
import { otherName } from '@/services/transaction-ingest/save-typed-expense'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

export interface UpdateExpenseParams {
  id: number
  amount: number
  /** Null for an expense with no merchant. */
  merchantName: string | null
  /** Only the capitals or the punctuation of the merchant's name changed: that is kept as typed. */
  isCorrection: boolean
  /** Null for an expense that stays uncategorized. */
  categoryId: number | null
  /** Also move the merchant's other expenses to the category, and file its new ones under it. */
  allFromMerchant: boolean
}

/** Saves the edit. Returns the merchant's name when the user typed another of its names, else null. */
export async function updateExpenseWithNames(params: UpdateExpenseParams): Promise<string | null> {
  const { id, amount, merchantName, isCorrection, categoryId, allFromMerchant } = params
  const db = getDrizzleDb()

  // Any of its names finds a merchant, as on New expense.
  const found = merchantName === null || isCorrection ? null : await findMerchantByAnyName(db, merchantName)
  const merchantId = merchantName === null ? null : (found?.id ?? (await getOrCreateMerchantIdByName(db, merchantName)))
  await updateTransaction(db, { id, amount, merchantId, categoryId })
  if (allFromMerchant && merchantId !== null && categoryId !== null)
    await setMerchantCategory(db, merchantId, categoryId, { moveAll: true })
  return found && merchantName !== null ? otherName(found.name, merchantName) : null
}

export function useUpdateExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateExpenseWithNames,
    onSuccess: () => invalidateExpenseQueries(queryClient),
  })
}
