import { getDrizzleDb } from '@/services/database/db'
import {
  recategoriseExpense,
  type RecategoriseExpenseInput,
} from '@/services/database/merchant-category-groups-repository'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

/** Moves an expense, or every expense of its merchant, to a category (recategoriseExpense). */
export function useRecategoriseExpense() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: RecategoriseExpenseInput) => recategoriseExpense(getDrizzleDb(), input),
    onSuccess: () => invalidateExpenseQueries(queryClient),
  })
}
