import { getDrizzleDb } from '@/services/database/db'
import { deleteUserTemplate, listStatementTemplates } from '@/services/statement-import/statement-templates'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export const STATEMENT_TEMPLATES_QUERY_KEY = ['statement-templates'] as const

/** The user's statement templates and the bundled defaults. */
export function useStatementTemplates() {
  return useQuery({
    queryKey: STATEMENT_TEMPLATES_QUERY_KEY,
    queryFn: () => listStatementTemplates(getDrizzleDb()),
  })
}

/** Delete one of the user's templates. Transactions imported with it stay. */
export function useDeleteStatementTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (rowId: number) => deleteUserTemplate(getDrizzleDb(), rowId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: STATEMENT_TEMPLATES_QUERY_KEY }),
  })
}
