import { categories, merchants, transactions, type NewTransaction } from '@/db/schema'
import { findUnreadableFile } from '@/services/screenshots/screenshots'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { SharedPayment } from '@/types/shared-payment'
import { findRecorded, isSameRecorded } from './find-recorded'

jest.mock('@/services/screenshots/screenshots', () => ({ findUnreadableFile: jest.fn() }))

const PAID = new Date(2026, 10, 14, 16, 5)
const REFERENCE = '609218852764'

const PAYMENT: SharedPayment = {
  amount: 480,
  occurredAt: PAID,
  merchantName: 'Blue Tokai Coffee',
  reference: REFERENCE,
  bank: 'Demo Bank',
  account: '4321',
}

let dbFile: string
let local: LocalSqliteDb

beforeEach(async () => {
  jest.mocked(findUnreadableFile).mockResolvedValue(null)
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  await local.db.insert(categories).values({ id: 1, name: 'Food', icon: 'utensils', colorSlot: 0 })
  await local.db.insert(merchants).values([
    { id: 1, name: 'Blue Tokai Coffee' },
    { id: 2, name: 'Unknown' },
  ])
})

afterEach(() => {
  local.client.close()
  removeDbFile(dbFile)
})

/** Ids from 1 on, in this order. */
async function recorded(...rows: Partial<NewTransaction>[]) {
  await local.db.insert(transactions).values(
    rows.map((row, index) => ({
      id: index + 1,
      amount: 480,
      type: 'debit' as const,
      merchantId: 1,
      categoryId: 1,
      source: 'sms' as const,
      occurredAt: PAID,
      ...row,
    }))
  )
}
const find = (payment: Partial<SharedPayment> = {}) => findRecorded(local.db, { ...PAYMENT, ...payment })

const day = (offset: number) => new Date(2026, 10, 14 + offset, 10, 0)

it('finds nothing in an empty ledger', async () => {
  expect(await find()).toBeNull()
})

it('is the same with its reference, amount and direction, and tells what the sheet shows', async () => {
  await recorded({ refNumber: REFERENCE })
  expect(await find()).toEqual({
    id: 1,
    kind: 'same',
    isDeleted: false,
    hasScreenshot: false,
    amount: 480,
    occurredAt: PAID,
    source: 'sms',
    merchantName: 'Blue Tokai Coffee',
    category: { name: 'Food', icon: 'utensils', colorSlot: 0 },
  })
})

it('finds the reference on any day: the date of the receipt may not have been read', async () => {
  await recorded({ refNumber: REFERENCE, occurredAt: day(-40) })
  expect(await find()).toMatchObject({ id: 1, kind: 'same' })
})

it.each([
  ['another amount', { refNumber: REFERENCE, amount: 7480 }],
  ['no reference in Rose, the same day', { source: 'manual' as const }],
  ['no reference in Rose, the same account', { account: '4321' }],
  ['no reference in Rose, three days apart', { occurredAt: day(3) }],
])('asks about one with %s', async (_, row) => {
  await recorded(row)
  expect(await find()).toMatchObject({ id: 1, kind: 'maybe', isDeleted: false })
})

it.each([
  ['another reference', { refNumber: '700000000001' }],
  ['another amount and no reference', { amount: 481 }],
  ['no reference, four days apart', { occurredAt: day(4) }],
  ['another account', { account: '9999' }],
  ['money that came in, with the reference', { refNumber: REFERENCE, type: 'credit' as const }],
])('leaves one with %s alone', async (_, row) => {
  await recorded(row)
  expect(await find()).toBeNull()
})

describe('of several', () => {
  it('the reference says more than the amount and the day', async () => {
    await recorded({}, { refNumber: REFERENCE, amount: 7480, occurredAt: day(-9) })
    expect(await find()).toMatchObject({ id: 2, kind: 'maybe' })
  })

  it('one the user deleted counts only when no other one matches, and is always asked about', async () => {
    await recorded({ refNumber: REFERENCE, deletedAt: PAID }, { source: 'manual' })
    expect(await find()).toMatchObject({ id: 2, kind: 'maybe', isDeleted: false })
    await local.db.delete(transactions)
    await recorded({ refNumber: REFERENCE, deletedAt: PAID })
    expect(await find()).toMatchObject({ id: 1, kind: 'maybe', isDeleted: true })
  })
})

it('has no merchant for the shared Unknown of older versions, and no category for none', async () => {
  await recorded({ merchantId: 2, categoryId: null })
  expect(await find()).toMatchObject({ merchantName: null, category: null })
})

it('counts a screenshot that can never be read again as none', async () => {
  await recorded({ refNumber: REFERENCE })
  await local.client.execute(
    `INSERT INTO screenshots (transaction_id, file, width, height, crop, marks, reading, app)
     VALUES (1, 'a', 1, 1, '{}', '{}', '', 'gpay')`
  )
  expect(await find()).toMatchObject({ hasScreenshot: true })
  jest.mocked(findUnreadableFile).mockResolvedValue('a')
  expect(await find()).toMatchObject({ hasScreenshot: false })
})

it('compares two answers by what the user was told', async () => {
  await recorded({ refNumber: REFERENCE })
  const found = await find()
  expect(isSameRecorded(found, await find())).toBe(true)
  expect(isSameRecorded(found, null)).toBe(false)
  expect(isSameRecorded(null, null)).toBe(true)
  await local.db.update(transactions).set({ deletedAt: PAID })
  expect(isSameRecorded(found, await find())).toBe(false)
})
