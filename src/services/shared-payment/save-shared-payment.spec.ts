import {
  categories,
  merchantAliases,
  merchantCategoryGroups,
  merchants,
  screenshots,
  transactions,
  type NewTransaction,
} from '@/db/schema'
import { ensureMerchantCategoryGroup } from '@/services/database/merchant-category-groups-repository'
import { getExpenseStats } from '@/services/database/transactions-repository'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { fetchScreenshot, keepScreenshot, type NewKeptScreenshot } from '@/services/screenshots/screenshots'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { phoneFiles, phonePath, resetPhone, shrinkTo } from '@/test-utils/phone-files'
import type { SharedPayment } from '@/types/shared-payment'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { sameExpenseLine } from '@/utils/expense/same-expense-line'
import { eq } from 'drizzle-orm'
import * as fs from 'fs'
import { findRecorded } from './find-recorded'
import {
  addSharedPayment,
  changeSavedCategory,
  joinSharedPayment,
  undoSharedPayment,
  type Filed,
  type SavedSharedPayment,
} from './save-shared-payment'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')

const PAID = new Date(2026, 10, 14, 16, 5)
const REFERENCE = '609218852764'
const [FOOD, SHOPPING] = [1, 2]

const PAYMENT: SharedPayment = {
  amount: 480,
  occurredAt: PAID,
  merchantName: 'Blue Tokai Coffee',
  reference: REFERENCE,
  bank: 'Demo Bank',
  account: '4321',
}
const BOX = { x: 0, y: 0, width: 10, height: 10 }
const SHOT: NewKeptScreenshot = {
  image: { uri: 'file:///shared.png', width: 1080, height: 2400 },
  crop: BOX,
  marks: { amount: BOX },
  reading: { amount: 480 },
  app: 'gpay',
}
const NOT_FILED: Filed = { categoryId: null, isCategoryPicked: false }

let dbFile: string
let local: LocalSqliteDb

beforeEach(async () => {
  resetPhone()
  setEncryptionSecret(generateSecret())
  jest.mocked(shrinkImage).mockImplementation(shrinkTo(Buffer.from('a receipt'), { width: 1080, height: 2400 }))
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  await local.db.insert(categories).values([
    { id: FOOD, name: 'Food' },
    { id: SHOPPING, name: 'Shopping' },
  ])
  await local.db.insert(merchants).values({ id: 1, name: 'Swiggy' })
})

afterEach(() => {
  local.client.close()
  removeDbFile(dbFile)
})

/** Everything an Undo has to leave as it was. */
async function everything() {
  const { db } = local
  return {
    transactions: await db.select().from(transactions),
    merchants: await db.select().from(merchants),
    names: await db.select().from(merchantAliases),
    learned: await db.select().from(merchantCategoryGroups),
    screenshots: await db.select().from(screenshots),
    files: phoneFiles(),
    total: await getExpenseStats(db),
  }
}

const saved = (result: unknown) => {
  if (typeof result === 'string') throw new Error(`Not saved: ${result}`)
  return result as SavedSharedPayment
}
const add = async (payment: Partial<SharedPayment> = {}, filed: Partial<Filed> = {}) =>
  saved(await addSharedPayment(local.db, { ...PAYMENT, ...payment }, { ...NOT_FILED, ...filed }, SHOT, null))
const only = async () => (await local.db.select().from(transactions))[0]
const nameOf = async (id: number | null) =>
  (await local.db.select().from(merchants)).find((merchant) => merchant.id === id)?.name

describe('addSharedPayment', () => {
  it('makes one row with all the receipt says, and its screenshot', async () => {
    const before = await everything()
    const { transactionId } = await add({ merchantName: 'Swiggy' }, { merchantId: 1, categoryId: FOOD })

    const after = await everything()
    expect(after.transactions).toEqual([
      expect.objectContaining({
        id: transactionId,
        amount: 480,
        type: 'debit',
        source: 'screenshot',
        sourceId: null,
        smsId: null,
        addedByScanAt: null,
        occurredAt: PAID,
        refNumber: REFERENCE,
        bank: 'Demo Bank',
        account: '4321',
        merchantId: 1,
        categoryId: FOOD,
      }),
    ])
    expect((await fetchScreenshot(local.db, transactionId))?.reading).toEqual({ amount: 480 })
    // Nothing else: for a merchant Rose is sure of, no name and nothing learned.
    const { merchants, names, learned } = before
    expect(after).toMatchObject({ merchants, names, learned, total: { total: 480, count: 1 } })
    expect(after.files).toHaveLength(1)
  })

  it('makes the merchant it does not know, with its name, and is uncategorized without a category', async () => {
    await add()
    const expense = await only()
    expect(await nameOf(expense.merchantId)).toBe('Blue Tokai Coffee')
    expect(expense.categoryId).toBeNull()
    expect(await local.db.select().from(merchantAliases)).toMatchObject([
      { aliasKey: 'blue tokai coffee', merchantId: expense.merchantId },
    ])
    expect(await local.db.select().from(merchantCategoryGroups)).toEqual([])
  })

  it('finds the merchant by any of its names', async () => {
    await local.db.insert(merchantAliases).values({ aliasKey: 'bundl technologies', merchantId: 1 })
    await add({ merchantName: 'BUNDL TECHNOLOGIES' })
    expect((await only()).merchantId).toBe(1)
    expect(await local.db.select().from(merchants)).toHaveLength(1)
  })

  it('remembers a picked category for the merchant, and no other', async () => {
    await add({ merchantName: 'swiggy' }, { categoryId: FOOD, isCategoryPicked: true })
    expect(await local.db.select().from(merchantCategoryGroups)).toMatchObject([{ merchantId: 1, categoryId: FOOD }])
    await add({ merchantName: 'Swiggy', reference: '700000000001' }, { categoryId: SHOPPING })
    expect(await local.db.select().from(merchantCategoryGroups)).toHaveLength(1)
  })

  it.each(['', 'Unknown'])('has no merchant for the name "%s"', async (merchantName) => {
    await add({ merchantName }, { categoryId: FOOD, isCategoryPicked: true })
    expect(await only()).toMatchObject({ merchantId: null, categoryId: FOOD })
    expect(await local.db.select().from(merchants)).toHaveLength(1)
  })

  it('writes nothing when a match came in meanwhile, unless it is the one the user said it is not', async () => {
    await local.db.insert(transactions).values(expense({ source: 'manual' }))
    const before = await everything()
    const asNew = (answered: Awaited<ReturnType<typeof findRecorded>>) =>
      addSharedPayment(local.db, PAYMENT, NOT_FILED, SHOT, answered)

    expect(await asNew(null)).toBe('changed')
    const match = await findRecorded(local.db, PAYMENT)
    expect(await asNew({ ...match!, id: 99 })).toBe('changed')
    expect(await everything()).toEqual(before)

    saved(await asNew(match))
    expect((await everything()).total).toEqual({ total: 960, count: 2 })
  })

  it.each([
    ['before the image is stored', 0],
    ['while it is stored', 1],
  ])('writes nothing when the user has gone %s', async (_, asked) => {
    const before = await everything()
    let times = 0
    const isWanted = () => times++ < asked
    expect(await addSharedPayment(local.db, PAYMENT, NOT_FILED, SHOT, null, { isWanted })).toBe('stopped')
    expect(times).toBe(asked + 1)
    expect(await everything()).toEqual(before)
  })

  it('adds nothing when its screenshot cannot be stored', async () => {
    const before = await everything()
    jest.mocked(shrinkImage).mockRejectedValue(new Error('ENOSPC'))
    await expect(add()).rejects.toThrow('ENOSPC')
    expect(await everything()).toEqual(before)
  })
})

function expense(row: Partial<NewTransaction> = {}): NewTransaction {
  return {
    id: 50,
    amount: 480,
    type: 'debit',
    merchantId: 1,
    categoryId: SHOPPING,
    source: 'sms',
    occurredAt: PAID,
    updatedAt: new Date(2026, 10, 14, 17, 0),
    ...row,
  }
}

async function join(filed: Filed | null, payment: Partial<SharedPayment> = {}) {
  const shared = { ...PAYMENT, ...payment }
  const recorded = await findRecorded(local.db, shared)
  return saved(await joinSharedPayment(local.db, shared, recorded!, filed, SHOT))
}

describe('joinSharedPayment', () => {
  it('gives the expense the screenshot and what is blank in it, and adds nothing', async () => {
    await local.db.insert(transactions).values(expense({ refNumber: REFERENCE, bank: 'HDFC' }))
    await join(null)

    expect(await only()).toMatchObject({
      refNumber: REFERENCE,
      bank: 'HDFC',
      account: '4321',
      merchantId: 1,
      categoryId: SHOPPING,
      source: 'sms',
    })
    expect(await fetchScreenshot(local.db, 50)).not.toBeNull()
    expect((await everything()).total).toEqual({ total: 480, count: 1 })
  })

  it('leaves the merchant and the category of a certain match as they are, also when it has none', async () => {
    await local.db.insert(transactions).values(expense({ refNumber: REFERENCE, merchantId: null, categoryId: null }))
    await join(null)
    expect(await only()).toMatchObject({ merchantId: null, categoryId: null })
    expect(await local.db.select().from(merchants)).toHaveLength(1)
  })

  // The sheet says what "Same expense" keeps with this line.
  it.each([
    ['one with both', {}, { categoryId: FOOD, isCategoryPicked: false }],
    ['one with both, and a picked category', {}, { categoryId: FOOD, isCategoryPicked: true }],
    ['one without a merchant', { merchantId: null }, { categoryId: FOOD, isCategoryPicked: false }],
    ['one without a category', { categoryId: null }, { categoryId: FOOD, isCategoryPicked: false }],
    ['one with neither', { merchantId: null, categoryId: null }, { categoryId: FOOD, isCategoryPicked: true }],
    ['neither side with a category', { categoryId: null }, NOT_FILED],
  ])('does what the sheet says of "Same expense": %s', async (_, row, filed) => {
    await local.db.insert(transactions).values(expense({ source: 'manual', ...row }))
    const recorded = await findRecorded(local.db, PAYMENT)
    const line = sameExpenseLine({
      spend: {
        merchant: PAYMENT.merchantName,
        category: { id: filed.categoryId, name: filed.categoryId ? 'Food' : 'Uncategorized', look: null as never },
      },
      isCategoryPicked: filed.isCategoryPicked,
      recorded: { merchant: recorded!.merchantName, category: recorded!.category?.name ?? null },
    })
    await join(filed)

    const { merchantId, categoryId } = await only()
    const category = categoryId === FOOD ? 'Food' : categoryId === SHOPPING ? 'Shopping' : 'Uncategorized'
    expect(line).toContain(`“${await nameOf(merchantId)}”`)
    expect(line).toContain(`under ${category}.`)
    expect(line.includes('names it')).toBe('merchantId' in row)
  })

  it('writes nothing when the expense is another one by now', async () => {
    await local.db.insert(transactions).values(expense({ refNumber: REFERENCE }))
    const recorded = await findRecorded(local.db, PAYMENT)
    await local.db.update(transactions).set({ deletedAt: PAID })
    const before = await everything()
    expect(await joinSharedPayment(local.db, PAYMENT, recorded!, null, SHOT)).toBe('changed')
    expect(await everything()).toEqual(before)
  })

  it('never joins a deleted expense, or one with a screenshot', async () => {
    await local.db.insert(transactions).values(expense({ refNumber: REFERENCE }))
    const recorded = (await findRecorded(local.db, PAYMENT))!
    expect(() => joinSharedPayment(local.db, PAYMENT, { ...recorded, isDeleted: true }, null, SHOT)).toThrow()
    await keepScreenshot(local.db, 50, SHOT)
    const found = (await findRecorded(local.db, PAYMENT))!
    expect(found.hasScreenshot).toBe(true)
    expect(() => joinSharedPayment(local.db, PAYMENT, found, null, SHOT)).toThrow()
  })

  it('takes the place of a screenshot that can never be read again, and deletes its file', async () => {
    await local.db.insert(transactions).values(expense({ refNumber: REFERENCE }))
    await keepScreenshot(local.db, 50, SHOT)
    const [old] = phoneFiles()
    fs.writeFileSync(phonePath(old), 'damaged')

    await join(null)
    expect(phoneFiles()).toHaveLength(1)
    expect(phoneFiles()).not.toContain(old)
    expect(await fetchScreenshot(local.db, 50)).not.toBeNull()
  })
})

describe('Undo leaves everything as it was', () => {
  it.each<[string, Partial<SharedPayment>, Partial<Filed>]>([
    ['one Rose added by itself', { merchantName: 'Swiggy' }, { merchantId: 1, categoryId: FOOD }],
    ['a new merchant', {}, {}],
    ['a new merchant with a picked category', {}, { categoryId: FOOD, isCategoryPicked: true }],
    ['a merchant found by its name', { merchantName: 'SWIGGY' }, { categoryId: FOOD, isCategoryPicked: true }],
    ['no merchant', { merchantName: '' }, {}],
  ])('after %s', async (_, payment, filed) => {
    const before = await everything()
    await undoSharedPayment(local.db, await add(payment, filed))
    expect(await everything()).toEqual(before)
  })

  it.each<[string, Partial<NewTransaction>, Filed | null]>([
    ['the same payment', { refNumber: REFERENCE }, null],
    ['Same expense', { source: 'manual' }, { categoryId: FOOD, isCategoryPicked: true }],
    [
      'Same expense for one with neither',
      { merchantId: null, categoryId: null },
      { categoryId: FOOD, isCategoryPicked: true },
    ],
  ])('after a screenshot joined %s', async (_, row, filed) => {
    await local.db.insert(transactions).values(expense(row))
    const before = await everything()
    await undoSharedPayment(local.db, await join(filed))
    expect(await everything()).toEqual(before)
  })

  it('also after Change', async () => {
    const before = await everything()
    const done = await add({}, { categoryId: FOOD, isCategoryPicked: true })
    await changeSavedCategory(local.db, done, SHOPPING)
    expect((await only()).categoryId).toBe(SHOPPING)
    // What the user picked is what Rose remembers.
    expect(await local.db.select().from(merchantCategoryGroups)).toMatchObject([{ categoryId: SHOPPING }])
    await undoSharedPayment(local.db, done)
    expect(await everything()).toEqual(before)
  })

  it('but a merchant that something else uses by now stays', async () => {
    const done = await add()
    const { merchantId } = await only()
    await local.db.insert(transactions).values(expense({ merchantId, refNumber: '700000000001' }))
    await undoSharedPayment(local.db, done)
    expect(await nameOf(merchantId)).toBe('Blue Tokai Coffee')
    expect((await everything()).total.count).toBe(1)
  })

  it('and what was learned before stays learned', async () => {
    await ensureMerchantCategoryGroup(local.db, 1, FOOD)
    const before = await everything()
    await undoSharedPayment(
      local.db,
      await add({ merchantName: 'Swiggy' }, { categoryId: FOOD, isCategoryPicked: true })
    )
    expect(await everything()).toEqual(before)
  })
})

it('Change after Rose added it by itself teaches it nothing', async () => {
  const done = await add({ merchantName: 'Swiggy' }, { merchantId: 1, categoryId: FOOD })
  await changeSavedCategory(local.db, done, SHOPPING)
  expect(
    (await local.db.select().from(transactions).where(eq(transactions.id, done.transactionId)))[0].categoryId
  ).toBe(SHOPPING)
  expect(await local.db.select().from(merchantCategoryGroups)).toEqual([])
})
