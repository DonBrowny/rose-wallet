import { settle } from '@/test-utils/settle'
import type { KeptReceipt } from '@/types/receipt'
import type { KeepReceiptResult } from '@/types/receipt-store'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { changeAddingReceipts, showAddedReceipt, useReceiptsToLose, useRemoveReceipt } from './use-expense-receipts'
import { SCAN_ADDITIONS_QUERY_KEY, type ScanAdditions } from './use-scan-additions'

// What the result of a scan knows of receipts. What Expense detail shows is in receipt-screen.spec.tsx.
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/receipts/receipts', () => ({ fetchReceipts: jest.fn(), removeReceipt: jest.fn() }))

const KEY = [...SCAN_ADDITIONS_QUERY_KEY, 1]
const KEPT: KeepReceiptResult = {
  status: 'kept',
  receipt: { id: 1, kind: 'photo', image: null, addedAt: new Date(2026, 11, 12) } satisfies KeptReceipt,
}
const additions = (...counts: [number, number][]): ScanAdditions => ({
  added: [],
  linked: [],
  receiptCounts: new Map(counts),
})

let queryClient: QueryClient
beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})
afterEach(async () => {
  // The places go a moment after the receipts are there.
  await settle(2)
  queryClient.clear()
})

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
)
const countOf = (id: number) => queryClient.getQueryData<ScanAdditions>(KEY)?.receiptCounts.get(id)

/** A file that was being stored is stored. */
function store() {
  changeAddingReceipts(5, 1)
  return showAddedReceipt(queryClient, 5, KEPT)
}

/** The result of a scan is read for the first time, and `end` gives what it found. */
function readFirst(found: ScanAdditions) {
  let end = () => {}
  const read = queryClient.fetchQuery({
    queryKey: KEY,
    queryFn: () => new Promise<ScanAdditions>((resolve) => (end = () => resolve(found))),
  })
  return async () => {
    end()
    await read
  }
}

it('counts a receipt that is stored while the result of a scan is read for the first time', async () => {
  const end = readFirst(additions())
  const shown = store()
  await settle(2)
  await end()
  await shown

  expect(countOf(5)).toBe(1)
  expect(queryClient.getQueryState(KEY)?.isInvalidated).toBe(true)
})

it('goes on when such a read fails', async () => {
  const read = queryClient.fetchQuery({ queryKey: KEY, queryFn: () => Promise.reject(new Error('disk')) })
  const failed = expect(read).rejects.toThrow('disk')
  await expect(store()).resolves.toBeUndefined()
  await failed
})

it('counts one less when a receipt is removed during that read, and never less than none', async () => {
  const end = readFirst(additions([5, 2]))
  const { result } = await renderHook(() => useRemoveReceipt(5), { wrapper })
  const removed = result.current.mutateAsync(1)
  await settle(2)
  await end()
  await act(() => removed)
  expect(countOf(5)).toBe(1)

  queryClient.setQueryData(KEY, additions())
  await act(() => result.current.mutateAsync(2))
  expect(countOf(5)).toBe(0)
})

it('has a receipt in one count at every moment, from being stored to stored', async () => {
  queryClient.setQueryData(KEY, additions([5, 1]))
  changeAddingReceipts(5, 1)
  const seen: (number | undefined)[] = []
  const { rerender } = await renderHook(
    () => {
      const counts = useReceiptsToLose(queryClient.getQueryData<ScanAdditions>(KEY)?.receiptCounts ?? new Map())
      seen.push(counts.get(5))
    },
    { wrapper }
  )
  await act(() => showAddedReceipt(queryClient, 5, KEPT))
  await settle(2)
  await rerender({})

  expect(new Set(seen)).toEqual(new Set([2]))
})
