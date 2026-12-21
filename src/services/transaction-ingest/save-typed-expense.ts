import { TRANSACTION_SOURCE, TRANSACTION_TYPE } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { ensureMerchantCategoryGroup } from '@/services/database/merchant-category-groups-repository'
import { createMerchant, findMerchantByName } from '@/services/database/merchants-repository'
import { insertTransaction } from '@/services/database/transactions-repository'

export interface TypedExpense {
  amount: number
  /** Null saves it uncategorized. */
  categoryId: number | null
  /** The user picked the category, so the merchant's next expenses are filed under it too. */
  isCategoryPicked: boolean
  /** What it was, saved as the merchant. Blank for none. */
  name: string
  occurredAt: Date
}

/**
 * Save an expense the user typed in, with no SMS or statement behind it, and return its id. The merchant is
 * found by its name, ignoring case, so "swiggy" is the Swiggy the messages brought.
 */
export async function saveTypedExpense(db: AppDb, expense: TypedExpense): Promise<number> {
  const { amount, categoryId, isCategoryPicked, occurredAt } = expense
  const name = expense.name.trim()

  return db.transaction(async (tx) => {
    const merchantId = name ? ((await findMerchantByName(tx, name))?.id ?? (await createMerchant(tx, name))) : null
    if (merchantId !== null && categoryId !== null && isCategoryPicked) {
      await ensureMerchantCategoryGroup(tx, merchantId, categoryId)
    }

    return insertTransaction(tx, {
      amount,
      type: TRANSACTION_TYPE.Debit,
      categoryId,
      merchantId,
      occurredAt,
      source: TRANSACTION_SOURCE.Manual,
    })
  })
}
