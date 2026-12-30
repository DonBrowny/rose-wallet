import { merchantCategoryGroups, merchants, TRANSACTION_SOURCE, TRANSACTION_TYPE, transactions } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { findMerchantByAnyName } from '@/services/database/merchant-aliases-repository'
import { insertReceipt, LAST_TRANSACTION, type StoredReceipt } from '@/services/database/receipts-repository'
import { and, eq, sql, type SQL } from 'drizzle-orm'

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

/** Of a merchant that was just made, in the same database transaction: its row is the newest. */
const LAST_MERCHANT = sql<number>`(select max(${merchants.id}) from ${merchants})`

/** Whose expense it is, worked out before anything is written. */
export interface TypedMerchant {
  /** Null when the user typed no name. */
  id: number | SQL<number> | null
  /** The merchant's name, when it was there. */
  knownAs: string | null
  /** Makes the merchant when it is new, and has its next expenses filed under the category that was picked. */
  write: (tx: AppDb) => Promise<unknown>[]
}

type Named = Pick<TypedExpense, 'name' | 'categoryId' | 'isCategoryPicked'>

/** The merchant is found by any of its names, ignoring case, so "swiggy" is the Swiggy the messages brought. */
export async function lookUpTypedMerchant(db: AppDb, typed: Named): Promise<TypedMerchant> {
  const name = typed.name.trim()
  const found = name ? await findMerchantByAnyName(db, name) : null
  const remember = await rememberCategory(db, found?.id ?? null, typed)
  if (found) return { id: found.id, knownAs: found.name, write: (tx) => remember(tx, found.id) }
  if (!name) return { id: null, knownAs: null, write: () => [] }
  return {
    id: LAST_MERCHANT,
    knownAs: null,
    write: (tx) => [made(tx.insert(merchants).values({ name }).run()), ...remember(tx, LAST_MERCHANT)],
  }
}

/** For a merchant that is there, or null for one that is made: links it to a category that was picked, unless it is. */
export async function rememberCategory(
  db: AppDb,
  merchantId: number | null,
  { categoryId, isCategoryPicked }: Pick<TypedExpense, 'categoryId' | 'isCategoryPicked'>
): Promise<(tx: AppDb, merchantId: number | SQL<number>) => Promise<unknown>[]> {
  if (categoryId === null || !isCategoryPicked) return () => []
  if (merchantId !== null) {
    const { merchantId: merchant, categoryId: category } = merchantCategoryGroups
    const isLink = and(eq(merchant, merchantId), eq(category, categoryId))
    const [link] = await db.select({ id: merchantCategoryGroups.id }).from(merchantCategoryGroups).where(isLink)
    if (link) return () => []
  }
  return (tx, id) => {
    const link = { merchantId: id, categoryId } as typeof merchantCategoryGroups.$inferInsert
    return [made(tx.insert(merchantCategoryGroups).values(link).run())]
  }
}

/** Expo's driver has made the write when this is called; another one makes it later. */
const made = (write: unknown) => Promise.resolve(write)

/** Save an expense the user typed in, with no SMS or statement behind it and no receipt. */
export async function saveTypedExpense(db: AppDb, expense: TypedExpense): Promise<SavedTypedExpense> {
  const { id, savedAs } = await insertTypedExpense(db, expense, [])
  return { id, savedAs }
}

/**
 * Save an expense the user typed in, and the rows of the receipts that they put with
 * it, in their order. The files of those are written already, and are the caller's to finish or delete: `isKept` says of
 * each whether it got a row.
 *
 * All of it or nothing, also when the app is killed: every write is made before the first await of the transaction,
 * because Expo's driver commits when its callback returns (see insertSmsTransactions).
 */
export async function insertTypedExpense(
  db: AppDb,
  expense: TypedExpense,
  receipts: readonly StoredReceipt[]
): Promise<SavedTypedExpense & { isKept: boolean[] }> {
  const { amount, categoryId, occurredAt } = expense
  const merchant = await lookUpTypedMerchant(db, expense)

  const [rows, ids] = await db.transaction((tx) => {
    const writes = merchant.write(tx)
    const added = tx
      .insert(transactions)
      .values({
        amount,
        type: TRANSACTION_TYPE.Debit,
        categoryId,
        merchantId: merchant.id,
        occurredAt,
        source: TRANSACTION_SOURCE.Manual,
      } as typeof transactions.$inferInsert)
      .returning({ id: transactions.id })
      .all()
    const kept = Promise.all(receipts.map((receipt) => insertReceipt(tx, LAST_TRANSACTION, receipt)))
    return Promise.all([made(added) as Promise<{ id: number }[]>, kept, ...writes])
  })
  return {
    id: rows[0].id,
    savedAs: merchant.knownAs && otherName(merchant.knownAs, expense.name),
    isKept: ids.map((id) => id !== null),
  }
}

/** The merchant's name, unless it is what the user typed in other capitals. */
export function otherName(merchantName: string, typed: string): string | null {
  return merchantName.toLowerCase() === typed.trim().toLowerCase() ? null : merchantName
}
