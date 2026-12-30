import { TRANSACTION_SOURCE, transactions } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { countReceipts, insertReceipt, type StoredReceipt } from '@/services/database/receipts-repository'
import { finishReceiptFiles } from '@/services/receipts/receipt-files'
import { discardStoredReceipt } from '@/services/receipts/store-receipt'
import { findRecorded, isSameRecorded } from '@/services/shared-payment/find-recorded'
import type { RecordedPayment } from '@/types/shared-payment'
import { expenseTitle, UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { eq } from 'drizzle-orm'
import {
  insertTypedExpense,
  lookUpTypedMerchant,
  rememberCategory,
  type SavedTypedExpense,
  type TypedExpense,
} from './save-typed-expense'

// A typed expense with receipts. The paper in the user's hand is often of a payment that the bank's message has brought
// already, so this one asks "Already recorded?", as the SMS review and the share sheet do. One without receipts is saved
// by saveTypedExpense() alone, and is never asked about.

/** The expense in Rose that the typed one may be. */
export interface RecordedMatch extends RecordedPayment {
  /** How many receipts it has: five is the most, also together with the new ones. */
  receiptCount: number
}

/** What the user said about the match they were shown. */
export interface TypedAnswer {
  recorded: RecordedMatch
  isSame: boolean
}

export type TypedSaveOutcome =
  /** `leftOver`: how many receipts it had no room for. */
  | ({ status: 'saved'; leftOver: number } & SavedTypedExpense)
  /** The recorded expense has the receipts now, as many as fit: `kept`. */
  | { status: 'joined'; id: number; kept: number; title: string; amount: number }
  /** The user leaves the match deleted. Nothing is saved, and the receipts are still the caller's. */
  | { status: 'stays-deleted' }
  /** The match to ask about first. Nothing is saved. `typedAs`: the merchant's own name when Rose knows the typed one. */
  | { status: 'ask'; recorded: RecordedMatch; typedAs: string }

/**
 * Saves a typed expense with its receipts, all or nothing. When it may be one that Rose has, it writes nothing and gives
 * the match as the question: call it again with the answer. An answer about another match, because the ledger has changed
 * since, counts for nothing. The files of the receipts belong to their rows once it says `saved` or `joined`, and one
 * that did not fit is deleted; until then, and when this throws, they are the caller's.
 */
export async function saveTypedWithReceipts(
  db: AppDb,
  expense: TypedExpense,
  receipts: readonly StoredReceipt[],
  answer?: TypedAnswer
): Promise<TypedSaveOutcome> {
  const recorded = await findMatch(db, expense)
  if (recorded && !(answer && isSameMatch(answer.recorded, recorded))) {
    const { knownAs } = await lookUpTypedMerchant(db, expense)
    return { status: 'ask', recorded, typedAs: knownAs ?? expense.name.trim() }
  }
  if (!recorded || !answer?.isSame) {
    const { isKept, ...saved } = await insertTypedExpense(db, expense, receipts)
    settle(receipts, isKept)
    return { status: 'saved', ...saved, leftOver: isKept.filter((kept) => !kept).length }
  }
  if (recorded.isDeleted) return { status: 'stays-deleted' }
  return join(db, expense, recorded, receipts)
}

/** By the reconciler that messages, statements and screenshots go through. A typed expense has no reference. */
async function findMatch(db: AppDb, { amount, occurredAt, name }: TypedExpense): Promise<RecordedMatch | null> {
  const typed = { amount, occurredAt, merchantName: name, reference: null, bank: null, account: null }
  const recorded = await findRecorded(db, typed)
  return recorded && { ...recorded, receiptCount: await countReceipts(db, [recorded.id]) }
}

const isSameMatch = (a: RecordedMatch, b: RecordedMatch) => isSameRecorded(a, b) && a.receiptCount === b.receiptCount

/** After the writes: the files of a receipt with a row are finished, and those of one that got none go. */
function settle(receipts: readonly StoredReceipt[], isKept: readonly boolean[]): void {
  receipts.forEach((receipt, index) => {
    if (isKept[index]) finishReceiptFiles([receipt.file, receipt.previewFile])
    else discardStoredReceipt(receipt)
  })
}

/**
 * Gives a recorded expense the receipts, after its own. It keeps its merchant and its category, and gets those of the
 * typed one as commitSmsSave() does it: when it has none, and the category also when the user picked one
 * (sameExpenseLine() says so).
 */
async function join(
  db: AppDb,
  expense: TypedExpense,
  recorded: RecordedMatch,
  receipts: readonly StoredReceipt[]
): Promise<TypedSaveOutcome> {
  const { id } = recorded
  const [existing] = await db.select().from(transactions).where(eq(transactions.id, id))
  const name = expense.name.trim()
  // The shared "Unknown" of older versions is no merchant, so a match without a name gets the typed one.
  const named = recorded.merchantName === null && name ? await lookUpTypedMerchant(db, expense) : null
  const ownMerchantId = recorded.merchantName === null ? null : existing.merchantId
  const getsCategory = expense.categoryId !== null && (expense.isCategoryPicked || existing.categoryId === null)
  const remember = await rememberCategory(db, ownMerchantId, expense)
  const changes = {
    ...(named && { merchantId: named.id }),
    ...(getsCategory && { categoryId: expense.categoryId }),
  } as Partial<typeof transactions.$inferInsert>

  const [ids] = await db.transaction((tx) => {
    const writes = named?.write(tx) ?? (ownMerchantId === null ? [] : remember(tx, ownMerchantId))
    if (Object.keys(changes).length > 0) {
      const update = tx
        .update(transactions)
        .set({ ...changes, updatedAt: new Date() })
        .where(eq(transactions.id, id))
      writes.push(Promise.resolve(update.run() as unknown))
    }
    const kept = Promise.all(receipts.map((receipt) => insertReceipt(tx, id, receipt)))
    return Promise.all([kept, ...writes])
  })
  settle(
    receipts,
    ids.map((kept) => kept !== null)
  )

  const title = expenseTitle({
    source: TRANSACTION_SOURCE.Manual,
    merchantName: recorded.merchantName ?? named?.knownAs ?? (name || UNKNOWN_MERCHANT),
    categoryName: recorded.category?.name ?? 'Uncategorized',
  })
  return { status: 'joined', id, kept: ids.filter((kept) => kept !== null).length, title, amount: recorded.amount }
}
