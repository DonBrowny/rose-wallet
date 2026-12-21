import { getDrizzleDb } from '@/services/database/db'
import { deleteTransaction } from '@/services/database/transactions-repository'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

/** Soft-deletes an expense; every list and total follows. */
export function useDeleteExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => deleteTransaction(getDrizzleDb(), id),
    onSuccess: () => invalidateExpenseQueries(queryClient),
  })
}
