import { getDrizzleDb } from '@/services/database/db'
import { getStatementImports } from '@/services/database/statement-imports-repository'
import { undoStatementImport } from '@/services/statement-import/undo-statement-import'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'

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
    mutationFn: (importId: number) => undoStatementImport(getDrizzleDb(), importId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STATEMENT_IMPORTS_QUERY_KEY })
      invalidateExpenseQueries(queryClient)
    },
  })
}
