import { PATTERN_STATUS, patterns, transactions, type PatternStatus } from '@/db/schema'
import { setMessageFormatStatus } from '@/services/database/message-formats-repository'
import { PatternApprovalService } from '@/services/sms-parsing/pattern-approval-service'
import { saveTypedExpense } from '@/services/transaction-ingest/save-typed-expense'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { ReviewTxn } from '@/types/sms-parsing'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import React from 'react'
import { useGettingStarted } from './use-getting-started'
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

const restartTour = () => storage.set(MMKV_KEYS.APP.GETTING_STARTED_SEEN_AT, Date.now().toString())

function renderGettingStarted() {
  return renderHook(() => useGettingStarted(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
}

describe('after "Show the tour again"', () => {
  it('counts the formats reviewed after the restart, also those found before it', async () => {
    await addFormats(PATTERN_STATUS.NeedsReview, PATTERN_STATUS.Approved, PATTERN_STATUS.Approved)
    restartTour()
    const { result } = await renderGettingStarted()
    await waitFor(() => expect(result.current.patternProgress).toBe('0/2 reviewed'))

    // One tagged for the first time, one in use that is now ignored.
    await PatternApprovalService.approve('format-1', [SAMPLE])
    await setMessageFormatStatus(2, PATTERN_STATUS.Rejected)
    await act(() => invalidateFormatQueries(queryClient))

    await waitFor(() => expect(result.current.patternTourDone).toBe(true))
  })

  it('counts an expense added after the restart, also one from a day before it', async () => {
    await saveTypedExpense(local.db, { ...EXPENSE, occurredAt: LAST_WEEK })
    await local.db.update(transactions).set({ createdAt: LAST_WEEK })
    restartTour()
    await saveTypedExpense(local.db, { ...EXPENSE, occurredAt: LAST_WEEK })
    await saveTypedExpense(local.db, { ...EXPENSE, occurredAt: new Date() })

    const { result } = await renderGettingStarted()
    await waitFor(() => expect(result.current.expenseTourDone).toBe(true))
  })
})
