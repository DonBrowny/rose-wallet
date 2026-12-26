import { PATTERN_STATUS, patterns, transactions, type PatternStatus } from '@/db/schema'
import { setMessageFormatStatus } from '@/services/database/message-formats-repository'
import { deleteTransaction } from '@/services/database/transactions-repository'
import { PatternApprovalService } from '@/services/sms-parsing/pattern-approval-service'
import { saveTypedExpense } from '@/services/transaction-ingest/save-typed-expense'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { ReviewTxn } from '@/types/sms-parsing'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { ToastHost } from '@/ui/molecules/toast/toast-host'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native'
import { eq } from 'drizzle-orm'
import React from 'react'
import { useChangeFormatStatus } from './use-change-format-status'
import { restartGettingStarted, useGettingStarted } from './use-getting-started'
import { invalidateFormatQueries } from './use-message-formats'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('rose-sms-reader', () => ({}))

let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

const SAMPLE: ReviewTxn = {
  smsId: 1,
  amount: 250,
  type: 'debit',
  merchantRaw: 'Chai Point',
  date: 1,
  sender: 'AD-HDFCBK-S',
  body: 'Rs.250 paid to Chai Point',
}
const EXPENSE = { amount: 40, categoryId: null, isCategoryPicked: false, name: '' }
const LAST_WEEK = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

let local: LocalSqliteDb
let dbFile: string
let queryClient: QueryClient

beforeEach(async () => {
  storage.clearAll()
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
})

afterEach(() => {
  queryClient.clear()
  local.client.close()
  removeDbFile(dbFile)
  mockDb = undefined
})

/** Formats found, and reviewed when they are not needs-review, last week. */
async function addFormats(...statuses: PatternStatus[]) {
  await local.db.insert(patterns).values(
    statuses.map((status, index) => ({
      name: `format-${index + 1}`,
      groupingPattern: `format ${index + 1}`,
      extractionPattern: 'Rs.<AMT> paid to <MERCHANT>',
      status,
      createdAt: LAST_WEEK,
      updatedAt: LAST_WEEK,
    }))
  )
}

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
)

function renderGettingStarted() {
  return renderHook(() => useGettingStarted(), { wrapper })
}

async function progress(expected: { formatsReviewed: number; expensesAdded: number }) {
  const { result } = await renderGettingStarted()
  await waitFor(() => expect(result.current.progress).toEqual(expected))
  return result
}

describe('useGettingStarted', () => {
  it('counts every reviewed format, in use or ignored, and every expense of a first tour', async () => {
    await addFormats(PATTERN_STATUS.NeedsReview, PATTERN_STATUS.Approved, PATTERN_STATUS.Rejected)
    await saveTypedExpense(local.db, { ...EXPENSE, occurredAt: LAST_WEEK })

    await progress({ formatsReviewed: 2, expensesAdded: 1 })
  })

  it('leaves out money in, own transfers and deleted expenses', async () => {
    const { id } = await saveTypedExpense(local.db, { ...EXPENSE, occurredAt: LAST_WEEK })
    await deleteTransaction(local.db, id)
    await local.db.insert(transactions).values([
      { amount: 10, type: 'credit' },
      { amount: 10, type: 'debit', isTransfer: true },
    ])

    await progress({ formatsReviewed: 0, expensesAdded: 0 })
  })

  it('shows nothing once dismissed, also after the app starts again', async () => {
    const result = await progress({ formatsReviewed: 0, expensesAdded: 0 })

    await act(async () => result.current.dismiss())
    expect(result.current.progress).toBeUndefined()

    queryClient.clear()
    const { result: later } = await renderGettingStarted()
    await act(async () => {})
    expect(later.current.progress).toBeUndefined()
  })

  describe('after "Show the tour again"', () => {
    it('starts both tasks from nothing, on a Home that is already open', async () => {
      await addFormats(PATTERN_STATUS.Approved, PATTERN_STATUS.Approved)
      await saveTypedExpense(local.db, { ...EXPENSE, occurredAt: LAST_WEEK })
      await local.db.update(transactions).set({ createdAt: LAST_WEEK })
      storage.set(MMKV_KEYS.APP.GETTING_STARTED_SEEN, true)
      const { result } = await renderGettingStarted()

      await act(async () => restartGettingStarted())

      await waitFor(() => expect(result.current.progress).toEqual({ formatsReviewed: 0, expensesAdded: 0 }))
    })

    it('counts the formats reviewed after the restart, also those found before it', async () => {
      await addFormats(PATTERN_STATUS.NeedsReview, PATTERN_STATUS.Approved, PATTERN_STATUS.Approved)
      restartGettingStarted()
      const result = await progress({ formatsReviewed: 0, expensesAdded: 0 })

      // One tagged for the first time, one in use that is now ignored.
      await PatternApprovalService.approve('format-1', [SAMPLE])
      await setMessageFormatStatus(2, PATTERN_STATUS.Rejected)
      await act(() => invalidateFormatQueries(queryClient))

      await waitFor(() => expect(result.current.progress?.formatsReviewed).toBe(2))
    })

    it('does not count a change that was taken back with Undo', async () => {
      await addFormats(PATTERN_STATUS.Approved, PATTERN_STATUS.Approved)
      restartGettingStarted()
      const result = await progress({ formatsReviewed: 0, expensesAdded: 0 })
      const { result: change } = await renderHook(() => useChangeFormatStatus(), { wrapper })
      await render(<ToastHost />)

      await act(() => change.current({ id: 1, status: PATTERN_STATUS.Approved }, PATTERN_STATUS.Rejected, 'Ignored'))
      await waitFor(() => expect(result.current.progress?.formatsReviewed).toBe(1))
      await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))

      await waitFor(() => expect(result.current.progress?.formatsReviewed).toBe(0))
      const [format] = await local.db.select().from(patterns).where(eq(patterns.id, 1))
      expect(format.status).toBe(PATTERN_STATUS.Approved)
    })

    it('can be finished when every format is in use: teaching one again counts', async () => {
      await addFormats(PATTERN_STATUS.Approved, PATTERN_STATUS.Approved)
      restartGettingStarted()
      await PatternApprovalService.approve('format-1', [SAMPLE])
      await PatternApprovalService.approve('format-2', [SAMPLE])

      await progress({ formatsReviewed: 2, expensesAdded: 0 })
    })

    it('counts an expense added after the restart, also one from a day before it', async () => {
      await saveTypedExpense(local.db, { ...EXPENSE, occurredAt: LAST_WEEK })
      await local.db.update(transactions).set({ createdAt: LAST_WEEK })
      restartGettingStarted()
      await saveTypedExpense(local.db, { ...EXPENSE, occurredAt: LAST_WEEK })
      await saveTypedExpense(local.db, { ...EXPENSE, occurredAt: new Date() })

      await progress({ formatsReviewed: 0, expensesAdded: 2 })
    })
  })
})
