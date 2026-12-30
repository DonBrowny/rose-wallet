import { fetchExpensesWithReceipts } from '@/services/database/transactions-repository'
import { settle } from '@/test-utils/settle'
import type { ExpenseWithReceipts, KeptReceipt } from '@/types/receipt'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { changeAddingReceipts, showAddedReceipt, useRemoveReceipt } from './use-expense-receipts'
import { useReceiptCount, useReceiptsList } from './use-receipts-list'

// The list and the count after each change, also one that comes while they are read for the first time. The screens with a
// real database are in receipts-screen.spec.tsx.
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/transactions-repository')
jest.mock('@/services/receipts/receipts', () => ({ fetchReceipts: jest.fn(), removeReceipt: jest.fn() }))

/** What the database holds: how many receipts each expense has. */
let kept: number[]
let queryClient: QueryClient
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
)
const rows = () =>
  kept
    .map((receiptCount, index) => ({ id: index + 1, receiptCount }) as ExpenseWithReceipts)
    .filter((row) => row.receiptCount)

beforeEach(() => {
  jest.clearAllMocks()
  kept = [2, 1]
  jest.mocked(fetchExpensesWithReceipts).mockImplementation(async () => rows())
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
})
afterEach(async () => {
  await settle(2)
  queryClient.clear()
})

const show = async () =>
  (
    await renderHook(() => ({ list: useReceiptsList(), count: useReceiptCount(), removal: useRemoveReceipt(1) }), {
      wrapper,
    })
  ).result

const CHANGES: [string, (shown: Awaited<ReturnType<typeof show>>) => Promise<unknown>][] = [
  [
    'a receipt that is added',
    async () => {
      kept = [3, 1]
      changeAddingReceipts(1, 1)
      const receipt: KeptReceipt = { id: 9, kind: 'photo', image: null, addedAt: new Date() }
      await showAddedReceipt(queryClient, 1, { status: 'kept', receipt })
    },
  ],
  [
    'one that is removed',
    async (shown) => {
      kept = [1, 1]
      await shown.current.removal.mutateAsync(5)
    },
  ],
  [
    'the last one of an expense',
    async (shown) => {
      kept = [0, 1]
      await shown.current.removal.mutateAsync(5)
    },
  ],
  [
    'an expense that is saved, deleted or brought back',
    async () => {
      kept = [2, 1, 4]
      invalidateExpenseQueries(queryClient)
    },
  ],
]

it.each(CHANGES)('are right after %s', async (_, change) => {
  const shown = await show()
  await settle()
  expect(shown.current.count.data).toBe(3)

  await act(() => change(shown))
  await settle()
  expect(shown.current.list.data).toEqual(rows())
  expect(shown.current.count.data).toBe(kept.reduce((sum, count) => sum + count))
})

it.each(CHANGES)('are right after %s, while they are read for the first time', async (_, change) => {
  let end = () => {}
  // It has read the database before the change, and answers after it.
  const before = rows()
  jest.mocked(fetchExpensesWithReceipts).mockReturnValueOnce(new Promise((resolve) => (end = () => resolve(before))))
  const shown = await show()
  await settle(2)
  await act(() => change(shown))
  await act(async () => end())
  await settle()

  expect(shown.current.list.data).toEqual(rows())
  // The first read, and one after the change.
  expect(fetchExpensesWithReceipts).toHaveBeenCalledTimes(2)
})

it('go on when that first read fails', async () => {
  jest.mocked(fetchExpensesWithReceipts).mockRejectedValueOnce(new Error('disk'))
  const shown = await show()
  invalidateExpenseQueries(queryClient)
  await settle()
  expect(shown.current.count.data).toBe(3)
})

it('are read in one query for both', async () => {
  await show()
  await settle()
  expect(fetchExpensesWithReceipts).toHaveBeenCalledTimes(1)
})
