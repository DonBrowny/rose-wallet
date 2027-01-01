import {
  categories,
  merchantAliases,
  merchantCategoryGroups,
  merchants,
  patterns,
  smsMessages,
  transactions,
  type PatternStatus,
} from '@/db/schema'
import { setMerchantCategorySetting } from '@/services/database/merchants-repository'
import { undoSaveExpense } from '@/services/database/save-expense'
import * as ledgerRepository from '@/services/database/transactions-repository'
import { fetchScanAdditions, takeBackSpends } from '@/services/database/transactions-repository'
import { saveExpenseAnswered } from '@/test-utils/save-answered'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { eq } from 'drizzle-orm'
import { Platform } from 'react-native'
import { checkSMSPermission, readSMS } from 'rose-sms-reader'
import { addMoreSpends, findMoreSpends } from './more-spends'
import { fetchReviewQueue } from './review-queue'
import { scanMessages } from './scan-messages'
import { storeSms } from '@/services/database/sms-messages-repository'

// On a real database, from messages that wait for review. Only the native reader is replaced.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('rose-sms-reader', () => ({
  isAvailable: jest.fn(async () => true),
  checkSMSPermission: jest.fn(),
  readSMS: jest.fn(),
}))
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const NOW = new Date(2026, 7, 18, 20).getTime()
const FOOD = 1
const BILLS = 2
const SWIGGY = 1
const PAYTM = 2

let local: LocalSqliteDb
let dbFile: string

// Synthetic messages only.
const CARD = 'INR <AMT> spent on ICICI Bank Card XX0000 on 18-Aug-26 at <MERCHANT>. Avl Lmt: INR 50,000.00.'
const WALLET = 'Rs <AMT> paid to <MERCHANT> with Demo Wallet on 18-Aug-26.'
const REVERSED = 'Rs <AMT> debited with Demo Wallet for <MERCHANT> on 18-Aug-26 has been reversed.'
const message = (template: string, amount: string, merchant: string) =>
  template.replace('<AMT>', amount).replace('<MERCHANT>', merchant)

/** A message that waits for review. */
const wait = (body: string, minutesAgo: number) =>
  storeSms([{ sender: 'AD-HDFCBK-S', body, date: NOW - minutesAgo * MINUTE }], 'unmatched')
const card = (amount: string, minutesAgo: number, merchant = 'SWIGGY') =>
  wait(message(CARD, amount, merchant), minutesAgo)

async function addFormat(template: string, status: PatternStatus) {
  const groupingPattern = normalizeSMSTemplate(message(template, '480.00', 'SHOP'))
  await local.db
    .insert(patterns)
    .values({ name: groupingPattern, groupingPattern, extractionPattern: template, type: 'debit', status })
}

/** Expenses of a merchant, a month apart and before this one, as [amount, category]. */
async function past(merchantId: number, expenses: [number, number][]) {
  await local.db.insert(transactions).values(
    expenses.map(([amount, categoryId], index) => ({
      amount,
      categoryId,
      merchantId,
      type: 'debit' as const,
      source: 'manual' as const,
      occurredAt: new Date(NOW - (index + 1) * 30 * DAY),
    }))
  )
}

const ledger = async () => ({
  transactions: await local.db.select().from(transactions),
  merchants: await local.db.select().from(merchants),
  aliases: await local.db.select().from(merchantAliases),
  links: await local.db.select().from(merchantCategoryGroups),
})
const added = (amount = 95, merchantId = SWIGGY) => ({ merchantId, amount })
const offer = async (spend = added()) => (await findMoreSpends(await fetchReviewQueue(), [spend]))[0]
const amounts = async (spend = added()) => (await offer(spend))?.spends.map(({ sms }) => sms.amount) ?? null
const waiting = async () => (await fetchReviewQueue()).map(({ amount }) => amount)

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] })
  jest.replaceProperty(Platform, 'OS', 'android')
  storage.clearAll()
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([{ name: 'Food' }, { name: 'Bills' }, { name: 'Other' }])
  await local.db.insert(merchants).values([{ name: 'Swiggy' }, { name: 'Paytm' }])
  await addFormat(CARD, 'approved')
  await past(SWIGGY, [
    [120, FOOD],
    [310, FOOD],
    [95, FOOD],
  ])
  jest.mocked(checkSMSPermission).mockResolvedValue({ granted: true, canAskAgain: true, message: '' })
  jest.mocked(readSMS).mockResolvedValue({ messages: [] })
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
  local.client.close()
  removeDbFile(dbFile)
  mockDb = undefined
})

describe('what is offered', () => {
  it('is what waits from the merchant, newest first, and nothing from another', async () => {
    await card('263.00', 3)
    await card('271.00', 2)
    await card('480.00', 1, 'NEW SHOP')
    expect(await offer()).toMatchObject({
      categoryId: FOOD,
      amount: undefined,
      spends: [{ sms: { amount: 271 } }, { sms: { amount: 263 } }],
    })
    expect(await offer(added(95, PAYTM))).toBeNull()
  })

  it('is nothing when one waits, or before Rose is sure', async () => {
    await card('263.00', 3)
    expect(await offer()).toBeNull()

    await card('271.00', 2)
    await local.db.delete(transactions).where(eq(transactions.amount, 310))
    expect(await offer()).toBeNull()
  })

  it('is one amount only, when the merchant is used for several things', async () => {
    await past(PAYTM, [
      [799, BILLS],
      [799, BILLS],
      [500, FOOD],
      [500, FOOD],
    ])
    // Days apart, so that no two may be one payment.
    for (const [amount, days] of [
      ['799.00', 12],
      ['500.00', 10],
      ['799.00', 8],
      ['500.00', 6],
      ['310.00', 1],
    ] as const) {
      await card(amount, days * 24 * 60, 'PAYTM')
    }
    expect(await offer(added(799, PAYTM))).toMatchObject({ amount: 799, categoryId: BILLS, spends: { length: 2 } })
    expect(await amounts(added(500, PAYTM))).toEqual([500, 500])
    // Rose learned nothing from this one about those that wait.
    expect(await offer(added(310, PAYTM))).toBeNull()
  })

  it('has one category: a bill of a merchant Rose knows by its recent expenses is not offered with the rest (#284)', async () => {
    await past(PAYTM, [
      [120, FOOD],
      [799, BILLS],
      [130, FOOD],
      [799, BILLS],
      [140, FOOD],
    ])
    for (const [amount, days] of [
      ['799.00', 12],
      ['250.00', 10],
      ['799.00', 8],
      ['260.00', 6],
    ] as const) {
      await card(amount, days * 24 * 60, 'PAYTM')
    }
    expect((await fetchReviewQueue()).map(({ sure }) => sure?.categoryId)).toEqual([FOOD, BILLS, FOOD, BILLS])
    expect(await offer(added(799, PAYTM))).toMatchObject({ amount: 799, categoryId: BILLS, spends: { length: 2 } })
    expect(await offer(added(150, PAYTM))).toMatchObject({ amount: undefined, categoryId: FOOD })
    expect(await amounts(added(150, PAYTM))).toEqual([260, 250])
  })

  it.each([
    [
      'its format is not approved',
      async () => {
        await addFormat(WALLET, 'needs-review')
        await wait(message(WALLET, '284.00', 'SWIGGY'), 5)
      },
    ],
    [
      'the money came back, though its format is approved',
      async () => {
        await addFormat(REVERSED, 'approved')
        await wait(message(REVERSED, '284.00', 'SWIGGY'), 5)
      },
    ],
    ['it may be an expense that is recorded', () => card('310.00', 30 * 24 * 60 * 2)],
    ['it may be the same payment as another one of them', () => card('263.00', 1)],
    [
      'the user took it back before',
      async () => {
        await card('284.00', 5)
        await local.db.update(smsMessages).set({ takenBack: true }).where(eq(smsMessages.id, 3))
      },
    ],
  ])('leaves out a spend when %s, as a scan does', async (_, another) => {
    await card('263.00', 3)
    await card('271.00', 2)
    await another()
    // Rose knows where it would go: only the rule keeps it out.
    expect((await fetchReviewQueue()).map(({ sure }) => sure?.categoryId)).toEqual([FOOD, FOOD, FOOD])
    expect(await amounts()).toEqual([271, 263])

    await scanMessages()
    expect(await waiting()).toHaveLength(1)
  })

  it('is nothing for a merchant set to Always ask', async () => {
    await card('263.00', 3)
    await card('271.00', 2)
    await setMerchantCategorySetting(local.db, SWIGGY, 'always-ask')
    expect(await offer()).toBeNull()
  })
})

describe('adding what is offered', () => {
  beforeEach(async () => {
    await card('263.00', 4)
    await card('271.00', 3)
    await card('284.00', 2)
    await card('480.00', 1, 'NEW SHOP')
  })

  it('adds all of them as the user’s own: they count from then on, and no scan is said to have added them', async () => {
    const before = await ledger()
    expect(await addMoreSpends((await offer())!, added())).toHaveLength(3)

    const { transactions: rows, ...others } = await ledger()
    expect(rows.slice(3)).toMatchObject(
      [263, 271, 284].map((amount) => ({ amount, merchantId: SWIGGY, categoryId: FOOD, addedByScanAt: null }))
    )
    // One new row each and nothing else.
    expect({ ...others, transactions: rows.slice(0, 3) }).toEqual(before)
    expect(await waiting()).toEqual([480])
    expect(storage.contains(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT)).toBe(false)
    expect(await fetchScanAdditions(local.db, new Date(NOW))).toEqual([])
  })

  it('adds none when it fails, and none are lost', async () => {
    const before = await ledger()
    jest.spyOn(ledgerRepository, 'insertSmsTransactions').mockRejectedValueOnce(new Error('disk I/O error'))
    await expect(addMoreSpends((await offer())!, added())).rejects.toThrow('disk')
    expect(await ledger()).toEqual(before)
    expect(await waiting()).toEqual([480, 284, 271, 263])
    expect(await amounts()).toEqual([284, 271, 263])
  })

  it.each([
    [
      'one of them was skipped',
      () => local.db.update(smsMessages).set({ matchStatus: 'ignored' }).where(eq(smsMessages.id, 1)),
    ],
    ['another one waits too', () => card('299.00', 9)],
    ['Rose would file them elsewhere', () => setMerchantCategorySetting(local.db, SWIGGY, { categoryId: BILLS })],
    ['its format was ignored', () => local.db.update(patterns).set({ status: 'rejected' })],
  ])('adds nothing when %s since it was shown', async (_, change) => {
    const shown = (await offer())!
    await change()
    const before = await ledger()
    expect(await addMoreSpends(shown, added())).toBeNull()
    expect(await ledger()).toEqual(before)
  })

  it('is taken back together, exactly, and then left to the user', async () => {
    const before = await ledger()
    const ids = (await addMoreSpends((await offer())!, added()))!
    await takeBackSpends(local.db, ids)

    expect(await ledger()).toEqual(before)
    expect(await waiting()).toEqual([480, 284, 271, 263])
    expect(await offer()).toBeNull()
    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: false })
  })

  it('leaves an expense alone that was added before it', async () => {
    const [, first] = await fetchReviewQueue()
    const saved = await saveExpenseAnswered({
      smsId: first.smsId,
      smsDate: first.date,
      smsSender: first.sender,
      smsBody: first.body,
      merchantName: first.merchantRaw,
      categoryName: 'Food',
      isCategoryPicked: false,
      amount: first.amount,
    })
    const before = await ledger()
    const ids = (await addMoreSpends((await offer())!, added()))!
    expect(ids).toHaveLength(2)
    await takeBackSpends(local.db, ids)
    expect(await ledger()).toEqual(before)
    await undoSaveExpense(saved)
    expect((await ledger()).transactions).toHaveLength(3)
  })
})
