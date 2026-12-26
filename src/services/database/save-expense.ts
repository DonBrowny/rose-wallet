import { SMS_MATCH_STATUS, TRANSACTION_TYPE, type TransactionType } from '@/db/schema'
import {
  saveSmsTransaction,
  undoSmsSave,
  type SaveSmsOptions,
  type SmsSaveResult,
} from '@/services/transaction-ingest/save-sms-transaction'
import { getDrizzleDb } from './db'
import { ensurePatternSmsGroupLink } from './patterns-repository'
import { updateSmsMatchStatusByIds } from './sms-messages-repository'

export type SavedExpense = SmsSaveResult & { smsId: number; patternId?: number }

interface SaveExpense {
  /** Residual-queue row of the source SMS — every reviewed expense is queue-backed. */
  smsId: number
  smsDate: number
  /** Decrypted; the bank, account and reference are read from them. */
  smsSender: string
  smsBody: string
  merchantName: string
  sameAsMerchantId?: number
  categoryName: string
  isCategoryPicked: boolean
  patternId?: number
  amount: number
  currency?: string
  type?: TransactionType
  description?: string
}

/**
 * Save an SMS the user confirmed. When the transaction is already in the ledger (a statement
 * brought it, say), that row is updated instead of a second one being inserted; a match that
 * is not certain is put to the user through `confirmSameTransaction`.
 */
export async function saveExpense(input: SaveExpense, options: SaveSmsOptions): Promise<SavedExpense> {
  try {
    const { description, patternId, smsId, smsDate } = input
    const amount = Number(input.amount)

    // The transaction is written before the SMS is marked as matched: a save cut short in
    // between leaves the SMS in the review list, and saving it again links the same row.
    const saved = await saveSmsTransaction(
      getDrizzleDb(),
      {
        smsId,
        occurredAt: new Date(smsDate),
        sender: input.smsSender,
        body: input.smsBody,
        amount: Number.isFinite(amount) ? amount : 0,
        type: input.type ?? TRANSACTION_TYPE.Debit,
        currency: input.currency ?? 'INR',
        merchantName: input.merchantName.trim(),
        sameAsMerchantId: input.sameAsMerchantId,
        categoryName: input.categoryName.trim(),
        isCategoryPicked: input.isCategoryPicked,
        description,
      },
      options
    )

    await updateSmsMatchStatusByIds([smsId], SMS_MATCH_STATUS.Matched)
    if (patternId) {
      await ensurePatternSmsGroupLink(patternId, smsId, 1.0)
    }

    return { ...saved, smsId, patternId }
  } catch (error) {
    console.error('saveExpense failed', error)
    throw error
  }
}

/** Takes back saveExpense: the expense goes, and the SMS waits for review again. */
export async function undoSaveExpense({ smsId, undo }: SavedExpense): Promise<void> {
  // The SMS first: cut short in between, it is in the queue, and saving it again links the row that is still there.
  await updateSmsMatchStatusByIds([smsId], SMS_MATCH_STATUS.Unmatched)
  await undoSmsSave(getDrizzleDb(), undo)
}
