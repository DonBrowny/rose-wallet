import { TRANSACTION_SOURCE, transactions } from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { countReceipts, insertReceipt, type StoredReceipt } from '@/services/database/receipts-repository'
import { finishReceiptFiles } from '@/services/receipts/receipt-files'
import type { WaitingFile } from '@/services/receipts/receipts'
import { discardStoredReceipt, ReceiptStoreError, sealCopy } from '@/services/receipts/store-receipt'
import { findRecorded, isSameRecorded } from '@/services/shared-payment/find-recorded'
import type { RefusedReceipt } from '@/types/receipt-store'
import type { RecordedPayment } from '@/types/shared-payment'
import { expenseTitle, UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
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
  /** `refused`: the receipts that could not be kept. The expense is saved all the same. */
  | ({ status: 'saved'; refused: RefusedReceipt[] } & SavedTypedExpense)
  /** The recorded expense has the receipts now, as many as fit: `kept`. */
  | { status: 'joined'; id: number; kept: number; refused: RefusedReceipt[]; title: string; amount: number }
  /** The user leaves the match deleted. Nothing is saved. */
  | { status: 'stays-deleted' }
  /** The match to ask about first. Nothing is saved. `typedAs`: the merchant's own name when Rose knows the typed one. */
  | { status: 'ask'; recorded: RecordedMatch; typedAs: string }

export interface SaveWithReceiptsOptions {
  answer?: TypedAnswer
  /** Called before the first receipt is encrypted, which can take some seconds. */
  onSealing?: () => void
}

/**
 * Encrypts the receipts of a typed expense, and saves it with them, all or nothing. When it may be one that Rose has, it
 * does neither, and gives the match as the question: call it again with the answer. An answer about another match, because
 * the ledger has changed since, counts for nothing.
 *
 * A receipt that can't be encrypted is `refused`, and the expense is saved without it. The plain copies stay the caller's,
 * whatever this does. No encrypted file is left of one that got no row, also when this throws.
 */
export async function saveTypedWithReceipts(
  db: AppDb,
  expense: TypedExpense,
  waiting: readonly WaitingFile[],
  options: SaveWithReceiptsOptions = {}
): Promise<TypedSaveOutcome> {
  const { answer, onSealing } = options
  const recorded = await findMatch(db, expense)
  if (recorded && !(answer && isSameMatch(answer.recorded, recorded))) {
    const { knownAs } = await lookUpTypedMerchant(db, expense)
    return { status: 'ask', recorded, typedAs: knownAs ?? expense.name.trim() }
  }
  const same = answer?.isSame ? recorded : null
  if (same?.isDeleted) return { status: 'stays-deleted' }

  if (waiting.length > 0) onSealing?.()
  const { sealed, refused } = await seal(waiting, MAX_RECEIPTS - (same?.receiptCount ?? 0))
  let isDone = false
  try {
    // Encrypting takes a while. When another expense may be it by now, the answer is about nothing.
    if (sealed.length > 0 && !isSameMatch(await findMatch(db, expense), recorded)) {
      sealed.splice(0).forEach(discardStoredReceipt)
      return await saveTypedWithReceipts(db, expense, waiting, options)
    }
    const outcome = same ? await join(db, expense, same, sealed) : await insert(db, expense, sealed)
    isDone = true
    // The question has said it of the recorded one, before the answer.
    const leftOut = same ? 0 : waiting.length - sealed.length - refused.length
    return { ...outcome, refused: [...refused, ...outcome.refused, ...Array<RefusedReceipt>(leftOut).fill(NO_ROOM)] }
  } finally {
    if (!isDone) sealed.forEach(discardStoredReceipt)
  }
}

const NO_ROOM: RefusedReceipt = { status: 'refused', reason: 'no-room' }

/** Encrypts them in their order, one after another, until `room` are done: what does not fit is not encrypted. */
async function seal(waiting: readonly WaitingFile[], room: number) {
  const sealed: StoredReceipt[] = []
  const refused: RefusedReceipt[] = []
  for (const { checked, name } of waiting) {
    if (sealed.length >= room) break
    try {
      sealed.push(await sealCopy(checked, name))
    } catch (error) {
      if (!(error instanceof ReceiptStoreError)) console.warn('A receipt was not encrypted', error)
      refused.push({ status: 'refused', reason: error instanceof ReceiptStoreError ? error.reason : 'unreadable' })
    }
  }
  return { sealed, refused }
}

async function insert(db: AppDb, expense: TypedExpense, sealed: readonly StoredReceipt[]) {
  const { isKept, ...saved } = await insertTypedExpense(db, expense, sealed)
  return { status: 'saved' as const, ...saved, refused: settle(sealed, isKept) }
}

/** By the reconciler that messages, statements and screenshots go through. A typed expense has no reference. */
async function findMatch(db: AppDb, { amount, occurredAt, name }: TypedExpense): Promise<RecordedMatch | null> {
  const typed = { amount, occurredAt, merchantName: name, reference: null, bank: null, account: null }
  const recorded = await findRecorded(db, typed)
  return recorded && { ...recorded, receiptCount: await countReceipts(db, [recorded.id]) }
}

const isSameMatch = (a: RecordedMatch | null, b: RecordedMatch | null) =>
  isSameRecorded(a, b) && a?.receiptCount === b?.receiptCount

/** After the writes: the files of a receipt with a row are finished, and those of one that got none go. */
function settle(receipts: readonly StoredReceipt[], isKept: readonly boolean[]): RefusedReceipt[] {
  receipts.forEach((receipt, index) => {
    if (isKept[index]) finishReceiptFiles([receipt.file, receipt.previewFile])
    else discardStoredReceipt(receipt)
  })
  return isKept.filter((kept) => !kept).map(() => NO_ROOM)
}

/**
 * Gives a recorded expense the receipts, after its own. It keeps its merchant and its category, and gets those of the
 * typed one as commitSmsSave() does it: when it has none, and the category also when the user picked one
 * (sameExpenseLine() says so).
 */
async function join(db: AppDb, expense: TypedExpense, recorded: RecordedMatch, receipts: readonly StoredReceipt[]) {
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
  const refused = settle(
    receipts,
    ids.map((kept) => kept !== null)
  )

  const title = expenseTitle({
    source: TRANSACTION_SOURCE.Manual,
    merchantName: recorded.merchantName ?? named?.knownAs ?? (name || UNKNOWN_MERCHANT),
    categoryName: recorded.category?.name ?? 'Uncategorized',
  })
  return {
    status: 'joined' as const,
    id,
    kept: receipts.length - refused.length,
    refused,
    title,
    amount: recorded.amount,
  }
}
