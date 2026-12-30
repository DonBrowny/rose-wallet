import { getDrizzleDb } from '@/services/database/db'
import { fetchReceipts, removeReceipt } from '@/services/receipts/receipts'
import type { KeptReceipt } from '@/types/receipt'
import type { KeepReceiptResult } from '@/types/receipt-store'
import { MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
import { RECEIPTS_ON } from '@/utils/receipt/receipts-on'
import { notifyManager, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import { SCAN_ADDITIONS_QUERY_KEY } from './use-scan-additions'

export const EXPENSE_RECEIPTS_QUERY_KEY = 'expense-receipts'

const keyOf = (expenseId: number) => [EXPENSE_RECEIPTS_QUERY_KEY, expenseId]

/**
 * The receipts of an expense, each with its small picture. The pictures are in memory only while a screen that shows them
 * is open, as a payment screenshot is.
 */
export function useExpenseReceipts(expenseId: number) {
  return useQuery({
    queryKey: keyOf(expenseId),
    queryFn: () => fetchReceipts(getDrizzleDb(), expenseId),
    enabled: RECEIPTS_ON && Number.isInteger(expenseId),
    staleTime: 0,
    gcTime: 0,
    // The expense waits for it, and shows without receipts when they can't be read.
    retry: false,
  })
}

/** How many files are being stored for each expense, by its id. It outlives the screens: storing goes on without them. */
const useAddingStore = create<Record<number, number>>(() => ({}))

/** How many more receipts the expense is about to have. */
export function useAddingReceipts(expenseId: number): number {
  return useAddingStore((adding) => adding[expenseId] ?? 0)
}

export function changeAddingReceipts(expenseId: number, by: number): void {
  useAddingStore.setState((adding) => ({ [expenseId]: (adding[expenseId] ?? 0) + by }))
}

/** How many more fit, with those that are being stored counted in. */
export function roomForReceipts(kept: number, adding: number): number {
  return Math.max(0, MAX_RECEIPTS - kept - adding)
}

/** A file is stored, or refused: its place becomes the receipt, or goes. */
export function showAddedReceipt(queryClient: QueryClient, expenseId: number, result: KeepReceiptResult): void {
  // The query tells its screens a moment later, and the store at once. In one batch, or the place would be gone between.
  notifyManager.batch(() => {
    if (result.status === 'kept') {
      const { receipt } = result
      changeReceipts(queryClient, expenseId, (receipts) => [...receipts.filter(({ id }) => id !== receipt.id), receipt])
    }
    notifyManager.schedule(() => changeAddingReceipts(expenseId, -1))
  })
}

/** Changes what the open screens show, without decrypting every small picture again. */
function changeReceipts(
  queryClient: QueryClient,
  expenseId: number,
  change: (receipts: KeptReceipt[]) => KeptReceipt[]
): void {
  const queryKey = keyOf(expenseId)
  const isBeingRead = queryClient.getQueryState(queryKey)?.fetchStatus === 'fetching'
  queryClient.setQueryData<KeptReceipt[]>(queryKey, (receipts) => receipts && change(receipts))
  // What is read now may have been read before the change.
  if (isBeingRead) queryClient.invalidateQueries({ queryKey })
  // What the result of a scan asks before it is undone.
  queryClient.invalidateQueries({ queryKey: SCAN_ADDITIONS_QUERY_KEY })
}

/** Takes a receipt off its expense, for good. */
export function useRemoveReceipt(expenseId: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => removeReceipt(getDrizzleDb(), id),
    onSuccess: (_, removedId) =>
      changeReceipts(queryClient, expenseId, (receipts) => receipts.filter(({ id }) => id !== removedId)),
  })
}
