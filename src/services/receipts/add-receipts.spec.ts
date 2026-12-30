import type { AppDb } from '@/services/database/app-db'
import type { IncomingFile } from '@/types/receipt-file'
import type { KeepReceiptResult } from '@/types/receipt-store'
import { MAX_RECEIPT_BYTES } from '@/utils/receipt/receipt-limits'
import { addReceipts, NEXT_FILE_AFTER, setMaxReceiptBytes, whenReceiptsAreStored } from './add-receipts'
import { keepReceipts } from './receipts'

jest.mock('./receipts', () => ({ keepReceipts: jest.fn() }))

const db = {} as AppDb
const KEPT = { status: 'kept', receipt: { id: 1 } } as KeepReceiptResult
const LOCKED: KeepReceiptResult = { status: 'refused', reason: 'locked' }
const files = (...names: string[]): IncomingFile[] => names.map((name) => ({ uri: `content://${name}`, name }))

/** What was started, as `expense:name`, and how to end each. */
let started: string[]
let end: Record<string, (result: KeepReceiptResult) => void>

const turns = () => jest.advanceTimersByTimeAsync(0)

beforeEach(() => {
  jest.useFakeTimers()
  started = []
  end = {}
  jest.mocked(keepReceipts).mockImplementation((_, expenseId, [{ name = '' }]) => {
    started.push(`${expenseId}:${name}`)
    return new Promise((resolve) => (end[name] = (result) => resolve([result])))
  })
})
afterEach(() => jest.useRealTimers())

it('stores one after another, also those of another expense, and tells of each as it ends', async () => {
  const onResult = jest.fn()
  const first = addReceipts(db, 1, files('a', 'b'), onResult)
  const second = addReceipts(db, 2, files('c'), onResult)
  await turns()
  expect(started).toEqual(['1:a'])

  end.a(KEPT)
  await turns()
  expect(started).toEqual(['1:a', '1:b'])
  expect(onResult.mock.calls).toEqual([[KEPT]])

  end.b(LOCKED)
  await turns()
  expect(started).toEqual(['1:a', '1:b', '2:c'])
  end.c(KEPT)
  await expect(first).resolves.toEqual([KEPT, LOCKED])
  await expect(second).resolves.toEqual([KEPT])
})

it('goes on with the next file when one takes long, and still takes that one when it comes', async () => {
  const onResult = jest.fn()
  const all = addReceipts(db, 1, files('cloud', 'phone'), onResult)
  await jest.advanceTimersByTimeAsync(NEXT_FILE_AFTER - 1)
  expect(started).toEqual(['1:cloud'])
  await jest.advanceTimersByTimeAsync(1)
  expect(started).toEqual(['1:cloud', '1:phone'])

  end.phone(LOCKED)
  await turns()
  expect(onResult.mock.calls).toEqual([[LOCKED]])
  end.cloud(KEPT)
  await expect(all).resolves.toEqual([KEPT, LOCKED])
})

it('says when all that is being stored for an expense is stored', async () => {
  const stored = jest.fn()
  void addReceipts(db, 1, files('a', 'b'), () => {})
  void addReceipts(db, 2, files('c'), () => {})
  void whenReceiptsAreStored(1).then(stored)
  await turns()
  end.a(KEPT)
  await turns()
  expect(stored).not.toHaveBeenCalled()
  end.b(KEPT)
  await turns()
  expect(stored).toHaveBeenCalledTimes(1)
  end.c(KEPT)
  await turns()
  // Nothing is under way.
  await expect(whenReceiptsAreStored(1)).resolves.toBeUndefined()
})

it('has the limit of the app, or a lower one for a flow', async () => {
  const limits = () => jest.mocked(keepReceipts).mock.calls.map(([, , , options]) => options?.maxBytes)
  jest.mocked(keepReceipts).mockClear().mockResolvedValue([KEPT])
  await addReceipts(db, 1, files('a'), () => {})
  setMaxReceiptBytes(1024)
  await addReceipts(db, 1, files('b'), () => {})
  setMaxReceiptBytes(MAX_RECEIPT_BYTES)

  expect(limits()).toEqual([50 * 1024 * 1024, 1024])
})
