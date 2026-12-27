import { SMS_MATCH_STATUS, TRANSACTION_TYPE, type TransactionType } from '@/db/schema'
import {
  planSmsSave,
  saveSmsTransaction,
  undoSmsSave,
  type SameExpenseAnswer,
  type SmsSaveInput,
  type SmsSaveMatch,
  type SmsSaveResult,
} from '@/services/transaction-ingest/save-sms-transaction'
import { getDrizzleDb } from './db'
import { ensurePatternSmsGroupLink } from './patterns-repository'
import { returnSmsToReview, updateSmsMatchStatusByIds } from './sms-messages-repository'

export type SavedExpense = SmsSaveResult & { smsId: number; patternId?: number }

export interface SaveExpense {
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

function toSmsSave(input: SaveExpense): SmsSaveInput {
  const amount = Number(input.amount)
  return {
    smsId: input.smsId,
    occurredAt: new Date(input.smsDate),
    sender: input.smsSender,
    body: input.smsBody,
    amount: Number.isFinite(amount) ? amount : 0,
    type: input.type ?? TRANSACTION_TYPE.Debit,
    currency: input.currency ?? 'INR',
    merchantName: input.merchantName.trim(),
    sameAsMerchantId: input.sameAsMerchantId,
    categoryName: input.categoryName.trim(),
    isCategoryPicked: input.isCategoryPicked,
    description: input.description,
  }
}

/** The recorded expense to ask about before this one is saved, or null. It writes nothing. */
export async function findExpenseToAskAbout(input: SaveExpense): Promise<SmsSaveMatch | null> {
  const { needsReview, match } = await planSmsSave(getDrizzleDb(), toSmsSave(input))
  return needsReview ? match : null
}

/**
 * Save an SMS the user confirmed. When the transaction is already in the ledger (a statement
 * brought it, say), that row is updated instead of a second one being inserted. A match that
 * is not certain, or that the user deleted, is for them to decide: without their `answer` nothing
 * is written, and the match comes back as the question.
 */
export async function saveExpense(
  input: SaveExpense,
  answer?: SameExpenseAnswer
): Promise<SavedExpense | { question: SmsSaveMatch }> {
  try {
    const { patternId, smsId } = input

    // The transaction is written before the SMS is marked as matched: a save cut short in
    // between leaves the SMS in the review list, and saving it again links the same row.
    const outcome = await saveSmsTransaction(getDrizzleDb(), toSmsSave(input), answer)
    if (outcome.status === 'ask') return { question: outcome.match }
    const { status: _status, ...saved } = outcome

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
  await returnSmsToReview(getDrizzleDb(), [smsId])
  await undoSmsSave(getDrizzleDb(), undo)
}
