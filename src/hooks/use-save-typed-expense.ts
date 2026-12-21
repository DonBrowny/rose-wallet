import { getDrizzleDb } from '@/services/database/db'
import { saveTypedExpense, type TypedExpense } from '@/services/transaction-ingest/save-typed-expense'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

interface SaveTypedExpenseCallbacks {
  onSuccess: () => void
  onError: () => void
}

/** Saves an expense the user typed in; every list and total follows. The callbacks run even if the screen has closed. */
export function useSaveTypedExpense({ onSuccess, onError }: SaveTypedExpenseCallbacks) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (expense: TypedExpense) => saveTypedExpense(getDrizzleDb(), expense),
    onSuccess: () => {
      invalidateExpenseQueries(queryClient)
      onSuccess()
    },
    onError,
  })
}
