import type { AppDb } from '@/services/database/app-db'
import { saveExpense, type SavedExpense, type SaveExpense } from '@/services/database/save-expense'
import {
  saveSmsTransaction,
  type SmsSaveInput,
  type SmsSaveMatch,
  type SmsSaveResult,
} from '@/services/transaction-ingest/save-sms-transaction'

/** What the user would say to "Already recorded?": true for the same expense. */
interface Asked {
  confirmSameTransaction: (match: SmsSaveMatch) => Promise<boolean>
}

/** Saves an SMS, and answers the question about a recorded expense when there is one. Specs only. */
export async function saveSmsAnswered(db: AppDb, input: SmsSaveInput, asked: Asked): Promise<SmsSaveResult> {
  let outcome = await saveSmsTransaction(db, input)
  if (outcome.status === 'ask') {
    const { match } = outcome
    outcome = await saveSmsTransaction(db, input, { match, isSame: await asked.confirmSameTransaction(match) })
  }
  if (outcome.status === 'ask') throw new Error('Asked again')
  const { status: _, ...saved } = outcome
  return saved
}

/** Adds a spend of the review, and says that it is the same expense when it asks. Specs only. */
export async function saveExpenseAnswered(input: SaveExpense): Promise<SavedExpense> {
  let saved = await saveExpense(input)
  if ('question' in saved) saved = await saveExpense(input, { match: saved.question, isSame: true })
  if ('question' in saved) throw new Error('Asked again')
  return saved
}
