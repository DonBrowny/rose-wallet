import { getDrizzleDb } from '@/services/database/db'
import { countReceiptsOfImport } from '@/services/database/receipts-repository'
import { fetchIdsOfImport } from '@/services/database/transactions-repository'
import { fetchReceipts, removeReceipt } from '@/services/receipts/receipts'
import type { KeptReceipt } from '@/types/receipt'
import type { KeepReceiptResult } from '@/types/receipt-store'
import { MAX_RECEIPTS } from '@/utils/receipt/receipt-limits'
import { RECEIPTS_ON } from '@/utils/receipt/receipts-on'
import {
  notifyManager,
  useMutation,
  useQuery,
  useQueryClient,
  type Query,
  type QueryClient,
} from '@tanstack/react-query'
import { useMemo } from 'react'
import { create } from 'zustand'
import { SCAN_ADDITIONS_QUERY_KEY, type ScanAdditions } from './use-scan-additions'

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

/**
 * How many receipts go when these expenses do, by the expense's id: those that are kept, and those that are still being
 * stored, which nobody would hear of otherwise.
 */
export function useReceiptsToLose(kept: ReadonlyMap<number, number>): ReadonlyMap<number, number> {
  const adding = useAddingStore()
  return useMemo(() => withAdding(kept, adding), [kept, adding])
}

function withAdding(kept: ReadonlyMap<number, number>, adding: Record<number, number>): ReadonlyMap<number, number> {
  const all = new Map(kept)
  for (const [id, count] of Object.entries(adding)) all.set(Number(id), (all.get(Number(id)) ?? 0) + count)
  return all
}

/** The same for a statement import, counted now. */
export async function countReceiptsToLose(importId: number): Promise<number> {
  if (!RECEIPTS_ON) return 0
  // First: a file that is stored in between is then counted twice, and never left out.
  const adding = useAddingStore.getState()
  const ids = Object.keys(adding).map(Number)
  const [kept, ofImport] = await Promise.all([
    countReceiptsOfImport(getDrizzleDb(), importId),
    fetchIdsOfImport(getDrizzleDb(), importId, ids),
  ])
  return ofImport.reduce((sum, id) => sum + adding[id], kept)
}

/** A file is stored, or refused: its place becomes the receipt, or goes. */
export async function showAddedReceipt(
  queryClient: QueryClient,
  expenseId: number,
  result: KeepReceiptResult
): Promise<void> {
  await firstReadsEnd(queryClient)
  // The query tells its screens a moment later, and the store at once. In one batch, or the place would be gone between.
  notifyManager.batch(() => {
    if (result.status === 'kept') {
      const { receipt } = result
      const add = (receipts: KeptReceipt[]) => [...receipts.filter(({ id }) => id !== receipt.id), receipt]
      changeReceipts(queryClient, expenseId, add, 1)
    }
    notifyManager.schedule(() => changeAddingReceipts(expenseId, -1))
  })
}

/**
 * Resolves once no query that a receipt changes is being read for the first time. Such a read can have started before the
 * change. It has no data yet that could be changed, and invalidateQueries() does not start it again: it takes it for the
 * new one.
 */
async function firstReadsEnd(queryClient: QueryClient): Promise<void> {
  const isFirstRead = ({ state }: Query) => state.fetchStatus === 'fetching' && state.data === undefined
  const queries = [[EXPENSE_RECEIPTS_QUERY_KEY], SCAN_ADDITIONS_QUERY_KEY].flatMap((queryKey) =>
    queryClient.getQueryCache().findAll({ queryKey, predicate: isFirstRead })
  )
  // Of a query that is being read, fetch() gives that read. One that fails is the screen's to tell.
  await Promise.all(queries.map((query) => query.fetch().catch(() => {})))
}

/** Changes what the open screens show, without decrypting every small picture again. `by`: one more, or one less. */
function changeReceipts(
  queryClient: QueryClient,
  expenseId: number,
  change: (receipts: KeptReceipt[]) => KeptReceipt[],
  by: 1 | -1
): void {
  const queryKey = keyOf(expenseId)
  const isBeingRead = queryClient.getQueryState(queryKey)?.fetchStatus === 'fetching'
  queryClient.setQueryData<KeptReceipt[]>(queryKey, (receipts) => receipts && change(receipts))
  // What is read now may have been read before the change.
  if (isBeingRead) queryClient.invalidateQueries({ queryKey })

  // What the result of a scan asks before it is undone: at once, so that a receipt is never in neither count.
  queryClient.setQueriesData<ScanAdditions>({ queryKey: SCAN_ADDITIONS_QUERY_KEY }, (additions) => {
    if (!additions) return undefined
    const receiptCounts = new Map(additions.receiptCounts)
    receiptCounts.set(expenseId, Math.max(0, (receiptCounts.get(expenseId) ?? 0) + by))
    return { ...additions, receiptCounts }
  })
  queryClient.invalidateQueries({ queryKey: SCAN_ADDITIONS_QUERY_KEY })
}

/** Takes a receipt off its expense, for good. */
export function useRemoveReceipt(expenseId: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) => removeReceipt(getDrizzleDb(), id),
    onSuccess: async (_, removedId) => {
      await firstReadsEnd(queryClient)
      changeReceipts(queryClient, expenseId, (receipts) => receipts.filter(({ id }) => id !== removedId), -1)
    },
  })
}
