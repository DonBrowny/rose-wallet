import { getDrizzleDb } from '@/services/database/db'
import { restoreTransaction } from '@/services/database/transactions-repository'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

/**
 * Brings a deleted expense back; every list and total follows. A plain function rather than a mutation, so
 * the Undo of a toast still works after the screen that deleted the expense has closed.
 */
export function useRestoreExpense(): (id: number) => Promise<void> {
  const queryClient = useQueryClient()

  return useCallback(
    async (id: number) => {
      await restoreTransaction(getDrizzleDb(), id)
      invalidateExpenseQueries(queryClient)
    },
    [queryClient]
  )
}
