import { getDrizzleDb } from '@/services/database/db'
import type { DraftReceipts } from '@/services/receipts/receipt-drafts'
import { saveTypedExpense, type TypedExpense } from '@/services/transaction-ingest/save-typed-expense'
import {
  saveTypedWithReceipts,
  type TypedAnswer,
  type TypedSaveOutcome,
} from '@/services/transaction-ingest/save-typed-with-receipts'
import { MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
import { keepingReceiptsLabel } from '@/utils/receipt/receipt-words'
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { AccessibilityInfo } from 'react-native'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { addRestOfReceipts } from './use-add-receipts'

/**
 * How long Save waits for a file that is still being stored. One on the phone takes a few seconds. One that takes longer
 * waits for a cloud app, which may never give it: the expense is saved without it, and gets it when it comes.
 */
export const SAVE_WAITS_FOR = 10 * 1000

interface SaveTypedExpenseCallbacks {
  /** It is saved, or there is a question to ask first (`ask`). */
  onSuccess: (outcome: TypedSaveOutcome) => void
  onError: () => void
}

interface TypedSave {
  expense: TypedExpense
  /** The answer to the question of an earlier save. */
  answer?: TypedAnswer
}

/**
 * Saves an expense the user typed in, with the receipts of its form; every list and total follows. Call startSaving() of
 * the form first. The callbacks run even if the screen has closed.
 */
export function useSaveTypedExpense(form: DraftReceipts, { onSuccess, onError }: SaveTypedExpenseCallbacks) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ expense, answer }: TypedSave) => {
      try {
        return await saveWithForm(queryClient, form, expense, answer)
      } finally {
        // Not after a save that is done: the form is `done` then.
        form.stopSaving()
      }
    },
    onSuccess: (outcome) => {
      if (outcome.status !== 'ask') invalidateExpenseQueries(queryClient)
      onSuccess(outcome)
    },
    onError,
  })
}

async function saveWithForm(
  queryClient: QueryClient,
  form: DraftReceipts,
  expense: TypedExpense,
  answer?: TypedAnswer
): Promise<TypedSaveOutcome> {
  const { adding } = form.store.getState()
  // The save that asked has waited already.
  if (adding > 0 && !answer) {
    if (form.isHere()) AccessibilityInfo.announceForAccessibility(`Saving. ${keepingReceiptsLabel(adding)}.`)
    await form.settled(SAVE_WAITS_FOR)
  }

  const now = form.store.getState()
  const db = getDrizzleDb()
  const count = now.drafts.length + now.adding
  // Without a receipt it is saved as ever, and nothing is asked. An answer counts all the same: the last receipt can have
  // been refused while the question was open.
  if (count === 0 && !answer) {
    const saved = await saveTypedExpense(db, expense)
    form.handOver([])
    return { status: 'saved', ...saved, leftOver: 0 }
  }

  const receipts = now.drafts.map(({ stored }) => stored)
  let outcome = await saveTypedWithReceipts(db, expense, receipts, answer)
  // The user has left after Save, so nobody can answer. They wanted it saved, and it is, as one without receipts would be.
  while (outcome.status === 'ask' && !form.isHere()) {
    outcome = await saveTypedWithReceipts(db, expense, receipts, { recorded: outcome.recorded, isSame: false })
  }

  if (outcome.status === 'stays-deleted') form.discard()
  if (outcome.status === 'saved' || outcome.status === 'joined') {
    // As the question said it, when the answer was given.
    const isRoomTold = outcome.status === 'joined' && (answer?.recorded.receiptCount ?? 0) + count > MAX_RECEIPTS
    void addRestOfReceipts(queryClient, outcome.id, form.handOver(receipts), isRoomTold)
  }
  return outcome
}
