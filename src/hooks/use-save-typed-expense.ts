import { getDrizzleDb } from '@/services/database/db'
import type { DraftReceipts } from '@/services/receipts/receipt-drafts'
import { saveTypedExpense, type TypedExpense } from '@/services/transaction-ingest/save-typed-expense'
import {
  saveTypedWithReceipts,
  type TypedAnswer,
  type TypedSaveOutcome,
} from '@/services/transaction-ingest/save-typed-with-receipts'
import { MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { addRestOfReceipts } from './use-add-receipts'
import type { SavingOverlayControl } from './use-saving-overlay'

/**
 * How long Save waits for a file that is still on its way. One on the phone takes a few seconds. One that takes longer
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
 * Saves an expense the user typed in, with the receipts of its form, which are encrypted now; every list and total
 * follows. `overlay` shows while that takes a while, and is gone before the callbacks run. Call startSaving() of the form
 * first. The callbacks run even if the screen has closed.
 */
export function useSaveTypedExpense(
  form: DraftReceipts,
  overlay: SavingOverlayControl,
  { onSuccess, onError }: SaveTypedExpenseCallbacks
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ expense, answer }: TypedSave) => {
      overlay.begin()
      try {
        return await saveWithForm(queryClient, form, overlay, expense, answer)
      } finally {
        await overlay.end()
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
  overlay: SavingOverlayControl,
  expense: TypedExpense,
  answer?: TypedAnswer
): Promise<TypedSaveOutcome> {
  const { adding } = form.store.getState()
  // The save that asked has waited already.
  if (adding > 0 && !answer) {
    overlay.show(adding)
    const stopCounting = form.store.subscribe(({ adding: left }) => overlay.show(left))
    await form.settled(SAVE_WAITS_FOR)
    stopCounting()
    overlay.show()
  }

  const now = form.store.getState()
  const db = getDrizzleDb()
  const count = now.drafts.length + now.adding
  // Without a receipt it is saved as ever, and nothing is asked. An answer counts all the same: the last receipt can have
  // been refused while the question was open.
  if (count === 0 && !answer) {
    const saved = await saveTypedExpense(db, expense)
    form.handOver([])
    return { status: 'saved', ...saved, refused: [] }
  }

  const onSealing = () => overlay.show()
  let outcome = await saveTypedWithReceipts(db, expense, now.drafts, { answer, onSealing })
  // It is asked once the layer has gone, which can take a moment. The user can leave until then.
  if (outcome.status === 'ask' && form.isHere()) await overlay.end()
  // The user has left after Save, so nobody can answer. They wanted it saved, and it is, as one without receipts would be.
  while (outcome.status === 'ask' && !form.isHere()) {
    const asNew = { recorded: outcome.recorded, isSame: false }
    outcome = await saveTypedWithReceipts(db, expense, now.drafts, { answer: asNew })
  }

  if (outcome.status === 'stays-deleted') form.discard()
  if (outcome.status === 'saved' || outcome.status === 'joined') {
    // As the question said it, when the answer was given.
    const isRoomTold = outcome.status === 'joined' && (answer?.recorded.receiptCount ?? 0) + count > MAX_RECEIPTS
    void addRestOfReceipts(queryClient, outcome.id, form.handOver(now.drafts), isRoomTold)
  }
  return outcome
}
