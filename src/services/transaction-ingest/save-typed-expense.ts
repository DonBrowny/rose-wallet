import { TRANSACTION_SOURCE, TRANSACTION_TYPE } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { findMerchantByAnyName } from '@/services/database/merchant-aliases-repository'
import { ensureMerchantCategoryGroup } from '@/services/database/merchant-category-groups-repository'
import { createMerchant } from '@/services/database/merchants-repository'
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

export interface SavedTypedExpense {
  id: number
  /** The merchant's name, when the user typed another of its names: the expense shows this one. Else null. */
  savedAs: string | null
}

/**
 * Save an expense the user typed in, with no SMS or statement behind it. The merchant is found by any of
 * its names, ignoring case, so "swiggy" is the Swiggy the messages brought.
 */
export async function saveTypedExpense(db: AppDb, expense: TypedExpense): Promise<SavedTypedExpense> {
  const { amount, categoryId, isCategoryPicked, occurredAt } = expense
  const name = expense.name.trim()

  return db.transaction(async (tx) => {
    const found = name ? await findMerchantByAnyName(tx, name) : null
    const merchantId = found?.id ?? (name ? await createMerchant(tx, name) : null)
    if (merchantId !== null && categoryId !== null && isCategoryPicked) {
      await ensureMerchantCategoryGroup(tx, merchantId, categoryId)
    }

    const id = await insertTransaction(tx, {
      amount,
      type: TRANSACTION_TYPE.Debit,
      categoryId,
      merchantId,
      occurredAt,
      source: TRANSACTION_SOURCE.Manual,
    })
    return { id, savedAs: found ? otherName(found.name, name) : null }
  })
}

/** The merchant's name, unless it is what the user typed in other capitals. */
export function otherName(merchantName: string, typed: string): string | null {
  return merchantName.toLowerCase() === typed.trim().toLowerCase() ? null : merchantName
}
