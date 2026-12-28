import { getDrizzleDb } from '@/services/database/db'
import { fetchScreenshot, removeScreenshot } from '@/services/screenshots/screenshots'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export const EXPENSE_SCREENSHOT_QUERY_KEY = 'expense-screenshot'

/**
 * The payment screenshot of an expense, decrypted; null when it has none, or none that can be read. The image is in
 * memory only while a screen that shows it is open: nothing is kept after that.
 */
export function useExpenseScreenshot(expenseId: number) {
  return useQuery({
    queryKey: [EXPENSE_SCREENSHOT_QUERY_KEY, expenseId],
    queryFn: () => fetchScreenshot(getDrizzleDb(), expenseId),
    enabled: Number.isInteger(expenseId),
    staleTime: 0,
    gcTime: 0,
    // The expense waits for it, and shows without it when it can't be read.
    retry: false,
  })
}

/** Takes the screenshot off its expense, for good. It is done once the open screens know that it is gone. */
export function useRemoveScreenshot() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (expenseId: number) => removeScreenshot(getDrizzleDb(), expenseId),
    onSuccess: (_, expenseId) => queryClient.invalidateQueries({ queryKey: [EXPENSE_SCREENSHOT_QUERY_KEY, expenseId] }),
  })
}
