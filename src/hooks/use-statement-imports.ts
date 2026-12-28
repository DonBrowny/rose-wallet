import { getDrizzleDb } from '@/services/database/db'
import { getStatementImports } from '@/services/database/statement-imports-repository'
import { removeScreenshotsOfGone } from '@/services/screenshots/clean-up-screenshots'
import { undoStatementImport } from '@/services/statement-import/undo-statement-import'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { SMS_TRANSACTIONS_QUERY_KEY } from './use-sms-transactions'

export const STATEMENT_IMPORTS_QUERY_KEY = ['statement-imports'] as const

/** Past statement imports, the latest first. */
export function useStatementImports() {
  return useQuery({
    queryKey: STATEMENT_IMPORTS_QUERY_KEY,
    queryFn: () => getStatementImports(getDrizzleDb()),
  })
}

/** Remove the rows an import added, and the import. Resolves to how many rows were removed. */
export function useUndoStatementImport() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (importId: number) => {
      const removed = await undoStatementImport(getDrizzleDb(), importId)
      await removeScreenshotsOfGone(getDrizzleDb())
      return removed
    },
    // Pending until the list has the import gone, so its Undo import is not offered again in between.
    onSuccess: () => {
      invalidateExpenseQueries(queryClient)
      // A message that a scan linked to one of its rows waits for review again.
      queryClient.invalidateQueries({ queryKey: [SMS_TRANSACTIONS_QUERY_KEY] })
      return queryClient.invalidateQueries({ queryKey: STATEMENT_IMPORTS_QUERY_KEY })
    },
  })
}
