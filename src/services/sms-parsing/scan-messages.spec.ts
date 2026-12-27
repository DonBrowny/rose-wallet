import {
  categories,
  merchantAliases,
  merchantAliasRejections,
  merchantCategoryGroups,
  merchants,
  patterns,
  smsMessages,
  transactions,
  type NewTransaction,
  type PatternStatus,
  type SmsMatchStatus,
} from '@/db/schema'
import { deleteCategory } from '@/services/database/category-edits-repository'
import { mergeMerchants, removeMerchantAlias, renameMerchant } from '@/services/database/merchant-aliases-repository'
import { setMerchantCategorySetting } from '@/services/database/merchants-repository'
import { setMessageFormatStatus } from '@/services/database/message-formats-repository'
import { saveExpense, undoSaveExpense } from '@/services/database/save-expense'
import * as smsRepository from '@/services/database/sms-messages-repository'
import * as ledgerRepository from '@/services/database/transactions-repository'
import {
  deleteTransaction,
  fetchScanAdditions,
  getExpenseStats,
  takeBackScanned,
} from '@/services/database/transactions-repository'
import { loadKnownMerchants } from '@/services/transaction-ingest/known-merchants'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { eq, inArray } from 'drizzle-orm'
import { Platform } from 'react-native'
import { checkSMSPermission, readSMS, type SMSMessage } from 'rose-sms-reader'
import { findMoreSpends } from './more-spends'
import { fetchReviewQueue, fetchSkippedSpends } from './review-queue'
import { scanMessages } from './scan-messages'

// From the phone's inbox to the ledger, on a real database. Only the native reader is replaced.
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
const SHOPPING = 3
const OTHER = 4

let inbox: SMSMessage[]
let local: LocalSqliteDb
let dbFile: string

// Synthetic messages only.
const card = (amount: string, merchant: string) =>
  `INR ${amount} spent on ICICI Bank Card XX0000 on 18-Aug-26 at ${merchant}. Avl Lmt: INR 50,000.00.`
const upi = (amount: string, merchant: string, ref: string, account = '0000') =>
  `Sent Rs.${amount}\nFrom HDFC Bank A/C *${account}\nTo ${merchant}\nOn 18/08/26\nRef ${ref}\nNot You?\nCall 00000000000`

const UPI_FORMAT =
  'Sent Rs.<AMT>\nFrom HDFC Bank A/C *0000\nTo <MERCHANT>\nOn 18/08/26\nRef 000000000009\nNot You?\nCall 00000000000'

function arrive(body: string, minutesAgo: number) {
  inbox.push({
    id: String(inbox.length + 1),
    body,
    address: 'AD-HDFCBK-S',
    date: NOW - minutesAgo * MINUTE,
    read: true,
    type: 1,
  })
}

async function addFormat(template: string, status: PatternStatus = 'approved') {
  const groupingPattern = normalizeSMSTemplate(template.replace('<AMT>', '480.00').replace('<MERCHANT>', 'SHOP'))
  await local.db
    .insert(patterns)
    .values({ name: groupingPattern, groupingPattern, extractionPattern: template, type: 'debit', status })
}

/** Expenses of a merchant, a month apart and before this one, as [amount, category]. */
async function past(
  merchantId: number | null,
  expenses: [number, number | null][],
  more: Partial<NewTransaction> = {}
) {
  await local.db.insert(transactions).values(
    expenses.map(([amount, categoryId], index) => ({
      amount,
      categoryId,
      merchantId,
      type: 'debit' as const,
      source: 'manual' as const,
      occurredAt: new Date(NOW - (index + 1) * 30 * DAY),
      ...more,
    }))
  )
}

async function addMerchant(name: string): Promise<number> {
  const [{ id }] = await local.db.insert(merchants).values({ name }).returning()
  return id
}

/** Swiggy, sure to be Food. */
async function knowSwiggy() {
  const id = await addMerchant('Swiggy')
  await past(id, [
    [120, FOOD],
    [310, FOOD],
    [95, FOOD],
  ])
  return id
}

/** What is left of what the last scan that added something added. */
function additions() {
  return fetchScanAdditions(local.db, new Date(storage.getNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT) ?? 0))
}

/** The spends a scan added, and those that wait, by amount. */
async function outcome() {
  const waiting = await fetchReviewQueue()
  return {
    added: (await additions()).map(({ amount, categoryName }) => [amount, categoryName]),
    waiting: waiting.map(({ amount }) => amount),
  }
}

async function scan() {
  expect(await scanMessages()).toMatchObject({ inbox: 'read' })
  return outcome()
}

/** Everything the ledger and what Rose has learned consist of. */
const ledger = async () => ({
  transactions: await local.db.select().from(transactions),
  merchants: await local.db.select().from(merchants),
  aliases: await local.db.select().from(merchantAliases),
  rejections: await local.db.select().from(merchantAliasRejections),
  links: await local.db.select().from(merchantCategoryGroups),
  categories: await local.db.select().from(categories),
  stats: await getExpenseStats(local.db),
})

const at = (time: number) => jest.setSystemTime(time)
const addedIds = async () => (await additions()).map(({ id }) => id)

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] })
  jest.replaceProperty(Platform, 'OS', 'android')
  storage.clearAll()
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db
    .insert(categories)
    .values([{ name: 'Food' }, { name: 'Bills' }, { name: 'Shopping' }, { name: 'Other' }])
  await addFormat('INR <AMT> spent on ICICI Bank Card XX0000 on 18-Aug-26 at <MERCHANT>. Avl Lmt: INR 50,000.00.')
  inbox = []
  jest.mocked(checkSMSPermission).mockResolvedValue({ granted: true, canAskAgain: true, message: '' })
  jest.mocked(readSMS).mockImplementation(async ({ startTimestamp, endTimestamp }) => ({
    messages: inbox.filter(({ date }) => date >= startTimestamp && date <= endTimestamp),
  }))
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
  local.client.close()
  removeDbFile(dbFile)
  mockDb = undefined
})

describe('what a scan adds', () => {
  it('is a spend of a merchant that was always in one category, and the rest waits', async () => {
    const swiggy = await knowSwiggy()
    arrive(card('263.00', 'SWIGGY'), 2)
    arrive(card('480.00', 'NEW SHOP'), 1)

    expect(await scan()).toEqual({ added: [[263, 'Food']], waiting: [480] })
    const [row] = await local.db.select().from(transactions).where(eq(transactions.amount, 263))
    expect(row).toMatchObject({ merchantId: swiggy, source: 'sms', sourceId: 1, smsId: 1, account: '0000' })
    expect(await local.db.select().from(smsMessages)).toMatchObject([
      { matchStatus: 'matched' },
      { matchStatus: 'unmatched' },
    ])
  })

  it('is the bill paid from a wallet that is used for shopping too', async () => {
    await past(await addMerchant('Paytm'), [
      [799, BILLS],
      [799, BILLS],
      [1250, SHOPPING],
      [340, SHOPPING],
    ])
    arrive(card('799.00', 'PAYTM'), 2)
    arrive(card('512.00', 'PAYTM'), 1)

    expect(await scan()).toEqual({ added: [[799, 'Bills']], waiting: [512] })
  })

  it('learns from expenses of every source, but from none deleted, moved between accounts, or a refund', async () => {
    const swiggy = await addMerchant('Swiggy')
    await past(swiggy, [[120, FOOD]])
    await past(swiggy, [[310, FOOD]], { source: 'statement' })
    arrive(card('263.00', 'SWIGGY'), 5)
    for (const more of [{ deletedAt: new Date(NOW) }, { isTransfer: true }, { type: 'credit' as const }]) {
      await past(swiggy, [[95, FOOD]], more)
      expect(await scan()).toEqual({ added: [], waiting: [263] })
    }

    await past(swiggy, [[96, FOOD]], { source: 'sms' })
    expect(await scan()).toEqual({ added: [[263, 'Food']], waiting: [] })
  })

  it('follows a category the user corrected', async () => {
    const swiggy = await knowSwiggy()
    arrive(card('263.00', 'SWIGGY'), 2)
    await local.db.update(transactions).set({ categoryId: SHOPPING }).where(eq(transactions.amount, 120))
    expect(await scan()).toEqual({ added: [], waiting: [263] })

    await local.db.update(transactions).set({ categoryId: SHOPPING }).where(eq(transactions.merchantId, swiggy))
    expect(await scan()).toEqual({ added: [[263, 'Shopping']], waiting: [] })
  })

  it('counts "Swiggy" and "SWIGGY" of an older version as one merchant, also to find them mixed', async () => {
    await past(await addMerchant('SWIGGY'), [
      [120, FOOD],
      [310, FOOD],
    ])
    const namesake = await addMerchant('Swiggy')
    await past(namesake, [[95, FOOD]])
    arrive(card('263.00', 'SWIGGY'), 2)
    expect(await scan()).toMatchObject({ added: [[263, 'Food']] })

    await past(namesake, [[60, BILLS]])
    arrive(card('264.00', 'SWIGGY'), 1)
    expect(await scan()).toMatchObject({ waiting: [264] })
  })

  it('has what waited from before, once Rose is sure of it', async () => {
    const swiggy = await addMerchant('Swiggy')
    arrive(card('263.00', 'SWIGGY'), 2)
    expect(await scan()).toEqual({ added: [], waiting: [263] })

    await past(swiggy, [
      [120, FOOD],
      [310, FOOD],
      [95, FOOD],
    ])
    expect(await scan()).toEqual({ added: [[263, 'Food']], waiting: [] })
  })
})

describe('what a scan never adds', () => {
  it('is a message whose format is not approved', async () => {
    await knowSwiggy()
    arrive(upi('263.00', 'SWIGGY', '000000000001'), 2)
    await addFormat('Sent Rs.<AMT>\nFrom HDFC Bank A/C *0000\nTo <MERCHANT>\nOn 18/08/26', 'needs-review')
    expect(await scan()).toEqual({ added: [], waiting: [263] })
  })

  it('is a possible duplicate of a typed or an imported expense, also one the user deleted', async () => {
    const swiggy = await knowSwiggy()
    const spend = { amount: 263, type: 'debit' as const, merchantId: swiggy, categoryId: FOOD }
    for (const source of ['manual', 'statement'] as const) {
      await local.db.delete(transactions).where(eq(transactions.amount, 263))
      await local.db.insert(transactions).values({ ...spend, source, occurredAt: new Date(NOW - 2 * DAY) })
      if (inbox.length === 0) arrive(card('263.00', 'SWIGGY'), 2)
      expect(await scan()).toEqual({ added: [], waiting: [263] })
    }

    const [{ id }] = await local.db.select().from(transactions).where(eq(transactions.amount, 263))
    await deleteTransaction(local.db, id)
    expect(await scan()).toEqual({ added: [], waiting: [263] })
  })

  it('is a spend that shares its reference with another payment', async () => {
    await knowSwiggy()
    await addFormat(UPI_FORMAT)
    await past(null, [[900, null]], { refNumber: '987654321012', occurredAt: new Date(NOW) })
    arrive(upi('263.00', 'SWIGGY', '987654321012'), 2)
    arrive(upi('264.00', 'SWIGGY', '987654321013'), 1)
    expect(await scan()).toEqual({ added: [[264, 'Food']], waiting: [263] })
  })

  it('is money that came in, or a payment that failed, though its format passes for an approved one', async () => {
    await knowSwiggy()
    await addFormat('INR <AMT> refunded to ICICI Bank Card XX0000 on 18-Aug-26 by <MERCHANT>.')
    await addFormat('Payment of INR <AMT> at <MERCHANT> on 18-Aug-26 with card XX0000 was successful.')
    arrive('INR 263.00 refunded to ICICI Bank Card XX0000 on 18-Aug-26 by SWIGGY.', 3)
    arrive('Payment of INR 264.00 at SWIGGY on 18-Aug-26 with card XX0000 was declined.', 2)
    await scan()
    expect(await additions()).toEqual([])
  })

  it('is money that came back, is on hold or never left, though every other word is as in its format', async () => {
    await knowSwiggy()
    await addFormat('INR <AMT> debited from A/c XX0000 to <MERCHANT> on 18-Aug-26. UPI Ref 000000000009')
    await addFormat('Rs.<AMT> spent on HDFC Bank Card x0000 at <MERCHANT> on 2026-08-18:09:09:09 Not You? Call 0000')
    const says = ['has been reversed', 'was refunded', 'was cancelled', 'is pending', 'is on hold', 'was declined']
    says.forEach((more, index) => {
      arrive(
        `INR ${201 + index}.00 debited from A/c XX0000 to SWIGGY on 19-Aug-26 ${more}. UPI Ref 98765432101${index}`,
        90 - index
      )
      arrive(
        `Rs.${301 + index} spent on HDFC Bank Card x0000 at SWIGGY on 2026-08-19:10:10:10 ${more}. Not You? Call 1111`,
        60 - index
      )
    })
    arrive('INR 401.00 debited from A/c XX0000 to SWIGGY on 19-Aug-26. UPI Ref 987654321019', 9)
    const { added, waiting } = await scan()
    expect(added).toEqual([[401, 'Food']])
    // None is lost either. A declined one is no spend at all, so it does not wait.
    expect(waiting).toEqual([305, 304, 303, 302, 301, 205, 204, 203, 202, 201])
  })

  it('is money that came back, when the user approved the wording itself', async () => {
    await knowSwiggy()
    await addFormat('INR <AMT> debited from A/c XX0000 to <MERCHANT> on 18-Aug-26 has been reversed.')
    arrive('INR 201.00 debited from A/c XX0000 to SWIGGY on 19-Aug-26 has been reversed.', 9)
    expect(await scan()).toEqual({ added: [], waiting: [201] })
  })

  it('is a spend of the shared "Unknown" of older versions, or with no merchant', async () => {
    const unknown = await addMerchant('Unknown')
    await local.db.insert(merchantAliases).values({ aliasKey: 'pos', merchantId: unknown })
    for (const merchantId of [unknown, null]) {
      await past(merchantId, [
        [263, FOOD],
        [263, FOOD],
        [263, FOOD],
      ])
    }
    arrive(card('263.00', 'Unknown'), 3)
    arrive(card('264.00', 'POS'), 2)
    expect(await scan()).toEqual({ added: [], waiting: [264, 263] })
  })

  it('is a merchant whose name has a long number that its key drops', async () => {
    await past(await addMerchant('Savings account'), [
      [120, BILLS],
      [310, BILLS],
      [95, BILLS],
    ])
    arrive(card('263.00', 'Savings account 12345678'), 3)
    arrive(card('264.00', 'Savings account'), 2)
    expect(await scan()).toEqual({ added: [[264, 'Bills']], waiting: [263] })
  })

  it('is a merchant that only looks like one Rose knows', async () => {
    await knowSwiggy()
    arrive(card('263.00', 'SWIGGY DEMO TOWN'), 2)
    expect(await scan()).toEqual({ added: [], waiting: [263] })
  })
})

describe('several spends in one scan', () => {
  it('are never sure on the word of each other', async () => {
    const paytm = await addMerchant('Paytm')
    await past(paytm, [[799, BILLS]])
    // The third ₹799, a week apart, would have two before it.
    arrive(card('799.00', 'PAYTM'), (14 * DAY) / MINUTE)
    arrive(card('799.00', 'PAYTM'), (7 * DAY) / MINUTE)
    arrive(card('799.00', 'PAYTM'), 1)
    expect(await scan()).toEqual({ added: [], waiting: [799, 799, 799] })

    // Sure of the first, it is sure of all three, and of what they are by then only in the next scan.
    await past(paytm, [[799, BILLS]], { occurredAt: new Date(NOW - 90 * DAY) })
    expect((await scan()).added).toHaveLength(3)
  })

  it('ask about the later of two with one amount and merchant', async () => {
    await knowSwiggy()
    arrive(card('263.00', 'SWIGGY'), 30)
    arrive(card('263.00', 'SWIGGY'), 5)
    expect(await scan()).toEqual({ added: [[263, 'Food']], waiting: [263] })
    expect((await fetchReviewQueue())[0].date).toBe(NOW - 5 * MINUTE)
  })

  it('ask when a bank and a wallet tell of one payment, each with a reference of its own', async () => {
    await knowSwiggy()
    await addFormat(UPI_FORMAT)
    await addFormat('Paid Rs.<AMT> to <MERCHANT> with Demo Wallet on 18-08-26. Txn ID 000000000009.')
    arrive(upi('70.00', 'SWIGGY', '987654321012'), 4)
    arrive('Paid Rs.70.00 to SWIGGY with Demo Wallet on 18-08-26. Txn ID 123456789012.', 3)
    expect(await scan()).toEqual({ added: [[70, 'Food']], waiting: [70] })

    // The same when the first was added by an earlier scan, or by the user.
    arrive('Paid Rs.70.00 to SWIGGY with Demo Wallet on 18-08-26. Txn ID 123456789013.', 2)
    expect((await scan()).waiting).toEqual([70, 70])
  })

  it('are both added when they come from two accounts, or on two days with references of their own', async () => {
    await knowSwiggy()
    await addFormat(UPI_FORMAT)
    arrive(upi('70.00', 'SWIGGY', '987654321012', '1111'), 4)
    arrive(upi('70.00', 'SWIGGY', '987654321013', '2222'), 3)
    arrive(upi('70.00', 'SWIGGY', '987654321014', '1111'), DAY / MINUTE)
    expect(await scan()).toMatchObject({
      waiting: [],
      added: [
        [70, 'Food'],
        [70, 'Food'],
        [70, 'Food'],
      ],
    })
  })

  it('are all added when there are many, also when the app is closed between two parts of them', async () => {
    await knowSwiggy()
    for (let index = 0; index < 120; index += 1) arrive(card(`${1000 + index}.00`, 'SWIGGY'), 200 - index)
    const real = ledgerRepository.insertSmsTransactions
    let calls = 0
    jest.spyOn(ledgerRepository, 'insertSmsTransactions').mockImplementation((...args) => {
      calls += 1
      return calls === 2 ? Promise.reject(new Error('closed')) : real(...args)
    })
    await expect(scanMessages()).rejects.toThrow('closed')
    expect((await outcome()).added).toHaveLength(50)

    at(NOW + DAY)
    expect(await scan()).toMatchObject({ added: { length: 120 }, waiting: [] })
    expect((await getExpenseStats(local.db)).count).toBe(123)
  })
})

describe('taking back what a scan added', () => {
  beforeEach(async () => {
    await knowSwiggy()
    arrive(card('263.00', 'SWIGGY'), 3)
    arrive(card('271.00', 'SWIGGY'), 2)
    arrive(card('480.00', 'NEW SHOP'), 1)
  })

  it('leaves the ledger, the queue and what Rose has learned as they were', async () => {
    const before = await ledger()
    expect(await scan()).toMatchObject({ waiting: [480] })
    expect((await ledger()).stats.count).toBe(before.stats.count + 2)

    await takeBackScanned(local.db, await addedIds())
    expect(await ledger()).toEqual(before)
    expect(await outcome()).toEqual({ added: [], waiting: [480, 271, 263] })
    // Rose still says what it would file them under.
    expect((await fetchReviewQueue()).map(({ sure }) => sure?.categoryId)).toEqual([undefined, FOOD, FOOD])
  })

  it('works for one, and then for the rest', async () => {
    const before = await ledger()
    await scan()
    const [newest] = await addedIds()
    await takeBackScanned(local.db, [newest])
    expect(await outcome()).toEqual({ added: [[263, 'Food']], waiting: [480, 271] })

    await takeBackScanned(local.db, await addedIds())
    expect(await ledger()).toEqual(before)
    expect(await outcome()).toEqual({ added: [], waiting: [480, 271, 263] })
  })

  it('has the user decide: the next scan does not add them again', async () => {
    await scan()
    await takeBackScanned(local.db, await addedIds())
    at(NOW + DAY)
    expect(await scan()).toEqual({ added: [], waiting: [480, 271, 263] })
  })

  it.each([
    ['waits', 'unmatched'],
    ['was skipped', 'skipped'],
  ] as const)('keeps a spend that may be the same payment waiting, while the one taken back %s', async (_, status) => {
    arrive(card('263.00', 'SWIGGY'), 1)
    expect(await scan()).toMatchObject({ waiting: [263, 480] })
    const [, taken] = await additions()
    expect(taken.amount).toBe(263)
    await takeBackScanned(local.db, await addedIds())
    await local.db.update(smsMessages).set({ matchStatus: status }).where(eq(smsMessages.takenBack, true))

    at(NOW + DAY)
    // One that comes later may be the same payment too.
    arrive(card('271.00', 'SWIGGY'), 0)
    await scan()
    expect((await outcome()).added).toEqual([])
    expect((await outcome()).waiting).toEqual(expect.arrayContaining([271, 263, 480]))
  })

  it('leaves an expense deleted since deleted, and takes back one that was corrected', async () => {
    await scan()
    const [newest, oldest] = await addedIds()
    await deleteTransaction(local.db, newest)
    await local.db.update(transactions).set({ categoryId: OTHER }).where(eq(transactions.id, oldest))
    expect(await addedIds()).toEqual([oldest])

    await takeBackScanned(local.db, await addedIds())
    expect(await outcome()).toEqual({ added: [], waiting: [480, 263] })
  })

  it('never brings up what an earlier scan added, also when the last one was deleted', async () => {
    await scan()
    const earlier = await addedIds()
    for (const [amount, takeOut] of [
      ['290.00', (id: number) => takeBackScanned(local.db, [id])],
      ['291.00', (id: number) => deleteTransaction(local.db, id)],
    ] as const) {
      at(Date.now() + 40 * DAY)
      inbox.push({ ...inbox[0], id: amount, body: card(amount, 'SWIGGY'), date: Date.now() })
      await scan()
      const [id, ...others] = await addedIds()
      expect(others).toEqual([])
      await takeOut(id)
      expect(await addedIds()).toEqual([])
    }
    expect(await local.db.select().from(transactions).where(inArray(transactions.id, earlier))).toHaveLength(2)
  })

  it('leaves expenses alone that no scan added', async () => {
    const before = await ledger()
    await takeBackScanned(local.db, [1, 2])
    expect(await ledger()).toEqual(before)
  })

  // Also when the app is killed meanwhile: tools/device-data/spends-cut-short.spec.ts.
  it('takes back none when it fails, and can be done again', async () => {
    const before = await ledger()
    await scan()
    const ids = await addedIds()
    const added = await ledger()
    jest.spyOn(smsRepository, 'returnSmsToReview').mockImplementationOnce(() => {
      throw new Error('closed')
    })
    await expect(takeBackScanned(local.db, ids)).rejects.toThrow('closed')
    expect(await ledger()).toEqual(added)
    expect(await outcome()).toMatchObject({
      added: [
        [271, 'Food'],
        [263, 'Food'],
      ],
      waiting: [480],
    })

    await takeBackScanned(local.db, ids)
    expect(await ledger()).toEqual(before)
    expect(await outcome()).toEqual({ added: [], waiting: [480, 271, 263] })
  })

  it('also has the user decide about a spend they added themselves and took back', async () => {
    const [spend] = await fetchReviewQueueAfterSkippedScan()
    const saved = await saveExpense(
      {
        smsId: spend.smsId,
        smsDate: spend.date,
        smsSender: spend.sender,
        smsBody: spend.body,
        merchantName: spend.merchantRaw,
        categoryName: 'Food',
        isCategoryPicked: false,
        amount: spend.amount,
      },
      { confirmSameTransaction: async () => true }
    )
    await undoSaveExpense(saved)
    await addFormat('Rs <AMT> paid to <MERCHANT> with Demo Wallet on 18-Aug-26.')
    expect((await scan()).waiting).toContain(90)
  })

  /** A Swiggy spend that waits because its format is not approved yet. */
  async function fetchReviewQueueAfterSkippedScan() {
    inbox = []
    arrive('Rs 90.00 paid to SWIGGY with Demo Wallet on 18-Aug-26.', 1)
    await scan()
    return fetchReviewQueue()
  }
})

describe('spends the user skipped', () => {
  const skip = (amount: number) => setStatus(amount, 'skipped')
  async function setStatus(amount: number, status: SmsMatchStatus) {
    const spend = (await fetchReviewQueue()).find((queued) => queued.amount === amount)!
    await smsRepository.updateSmsMatchStatusByIds([spend.smsId], status)
    return spend.smsId
  }
  const skipped = async () => (await fetchSkippedSpends()).map(({ amount }) => amount)
  const bringBack = (smsId: number) => smsRepository.returnSmsToReview(local.db, [smsId])

  beforeEach(() => {
    arrive(card('263.00', 'SWIGGY'), 9)
    arrive(card('480.00', 'NEW SHOP'), 6)
    arrive(card('271.00', 'SWIGGY'), 3)
  })

  it('are listed newest first, and no message Rose set aside itself is among them', async () => {
    arrive('Your parcel for Rs.99.00 is out for delivery today.', 5)
    await scan()
    // A message that was a candidate once, and is noise by the rules of now.
    await smsRepository.storeSms([{ sender: 'AD-HDFCBK-S', body: 'Rs.5 off your next order', date: NOW }], 'unmatched')
    // Skipped before skips had a status of their own.
    await setStatus(480, 'ignored')
    await skip(263)
    await skip(271)

    expect(await skipped()).toEqual([271, 263])
    const statuses = (await local.db.select().from(smsMessages)).map(({ matchStatus }) => matchStatus)
    expect(statuses.sort()).toEqual(['ignored', 'ignored', 'skipped', 'skipped'])
  })

  it('are never added by a scan, once Rose is sure of them, nor when they are brought back', async () => {
    await scan()
    await skip(263)
    const id = await skip(271)
    await knowSwiggy()
    at(NOW + DAY)
    expect(await scan()).toEqual({ added: [], waiting: [480] })

    await bringBack(id)
    expect(await skipped()).toEqual([263])
    expect(await scan()).toEqual({ added: [], waiting: [271, 480] })
    // It is the user's to add now, and Rose says where it would go.
    expect((await fetchReviewQueue())[0].sure?.categoryId).toBe(FOOD)
  })

  it('have another message that may be about the same payment wait too, from a scan and from an offer', async () => {
    arrive(card('263.00', 'SWIGGY'), 8)
    arrive(card('284.00', 'SWIGGY'), 2)
    await scan()
    const [twin] = (await fetchReviewQueue()).filter(({ amount }) => amount === 263)
    await smsRepository.updateSmsMatchStatusByIds([twin.smsId], 'skipped')
    const id = await knowSwiggy()

    const [more] = await findMoreSpends(await fetchReviewQueue(), [{ merchantId: id, amount: 95 }])
    expect(more?.spends.map(({ sms }) => sms.amount)).toEqual([284, 271])
    expect(await scan()).toEqual({
      added: [
        [284, 'Food'],
        [271, 'Food'],
      ],
      waiting: [480, 263],
    })
  })

  it('wait where their date puts them once they are brought back, also after messages are read again', async () => {
    await scan()
    const id = await skip(480)
    await bringBack(id)
    at(NOW + MINUTE)
    await scan()
    expect((await outcome()).waiting).toEqual([271, 480, 263])
    expect(await skipped()).toEqual([])
  })

  it('are not set aside as noise after they were brought back, whatever Rose makes of them by then', async () => {
    await smsRepository.storeSms([{ sender: 'AD-HDFCBK-S', body: 'Rs.5 off your next order', date: NOW }], 'skipped')
    await bringBack(1)
    await scan()
    expect(await local.db.select().from(smsMessages).where(eq(smsMessages.id, 1))).toMatchObject([
      { matchStatus: 'unmatched', takenBack: true },
    ])
  })

  it('are left out while their format is ignored, and are there again with it', async () => {
    await scan()
    await skip(263)
    await setMessageFormatStatus(1, 'rejected')
    expect(await skipped()).toEqual([])
    await setMessageFormatStatus(1, 'approved')
    expect(await skipped()).toEqual([263])
    expect((await outcome()).waiting).toEqual([271, 480])
  })
})

describe('a scan cut short', () => {
  beforeEach(async () => {
    await knowSwiggy()
    arrive(card('263.00', 'SWIGGY'), 9)
    arrive(card('271.00', 'SWIGGY'), 6)
    arrive(card('284.00', 'SWIGGY'), 3)
  })

  const ALL = [
    [284, 'Food'],
    [271, 'Food'],
    [263, 'Food'],
  ]

  it.each([
    ['once the expenses are added', 3],
    ['before anything is added', 0],
  ])('%s adds the others the next time, none twice, and tells of all', async (_, addedBefore) => {
    const insert = ledgerRepository.insertSmsTransactions
    jest.spyOn(ledgerRepository, 'insertSmsTransactions').mockImplementationOnce(async (...args) => {
      if (addedBefore > 0) await insert(...args)
      throw new Error('closed')
    })
    await expect(scanMessages()).rejects.toThrow('closed')
    expect((await outcome()).added).toHaveLength(addedBefore)

    at(NOW + DAY)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasAdded: true })
    expect(await outcome()).toEqual({ added: ALL, waiting: [] })
    expect((await getExpenseStats(local.db)).count).toBe(6)
    expect(storage.contains(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT)).toBe(false)
  })

  it('does not learn from what it added before it was cut short', async () => {
    const paytm = await addMerchant('Paytm')
    await past(paytm, [[799, BILLS]])
    storage.set(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT, NOW - DAY)
    await past(paytm, [[799, BILLS]], { addedByScanAt: new Date(NOW - DAY), occurredAt: new Date(NOW - 20 * DAY) })
    arrive(card('799.00', 'PAYTM'), 1)
    expect((await scan()).waiting).toEqual([799])
  })
})

describe('how a scan went', () => {
  it('says that it added nothing when an earlier one did', async () => {
    await knowSwiggy()
    arrive(card('263.00', 'SWIGGY'), 3)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasAdded: true })
    at(NOW + MINUTE)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasAdded: false })
    expect((await outcome()).added).toEqual([[263, 'Food']])
  })

  it('says so when the clock was set back since the scan before', async () => {
    await knowSwiggy()
    at(NOW + 90 * DAY)
    inbox.push({
      id: '1',
      body: card('263.00', 'SWIGGY'),
      address: 'AD-HDFCBK-S',
      date: Date.now(),
      read: true,
      type: 1,
    })
    await scan()
    at(NOW)
    arrive(card('271.00', 'SWIGGY'), 1)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasAdded: true })
    expect((await outcome()).added).toEqual([[271, 'Food']])
  })

  it('adds nothing when the messages cannot be read, or without SMS access', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const swiggy = await addMerchant('Swiggy')
    arrive(card('263.00', 'SWIGGY'), 3)
    await scan()
    await past(swiggy, [
      [120, FOOD],
      [310, FOOD],
      [95, FOOD],
    ])

    jest.mocked(readSMS).mockRejectedValueOnce(new Error('no cursor'))
    expect(await scanMessages()).toEqual({ inbox: 'failed', hasAdded: false })
    jest.mocked(checkSMSPermission).mockResolvedValue({ granted: false, canAskAgain: true, message: '' })
    expect(await scanMessages()).toEqual({ inbox: 'off', hasAdded: false })
    expect((await outcome()).waiting).toEqual([263])
  })

  it('is one scan when it is asked for twice', async () => {
    await knowSwiggy()
    arrive(card('263.00', 'SWIGGY'), 3)
    jest.mocked(readSMS).mockClear()
    await Promise.all([scanMessages(), scanMessages()])
    expect(readSMS).toHaveBeenCalledTimes(1)
    expect((await getExpenseStats(local.db)).count).toBe(4)
  })
})

it('reads the last month first, and then from three days before the last scan', async () => {
  jest.mocked(readSMS).mockClear()
  await scan()
  at(NOW + 40 * DAY)
  await scan()

  const ranges = jest
    .mocked(readSMS)
    .mock.calls.map(([{ startTimestamp, endTimestamp }]) => [startTimestamp, endTimestamp])
  expect(ranges).toEqual([
    [new Date(2026, 6, 18, 20).getTime(), NOW],
    [NOW - 3 * DAY, NOW + 40 * DAY],
  ])
})

it('offers a finished payment that names the next one, never adds it, and offers no notice of a payment to come', async () => {
  await knowSwiggy()
  await addFormat('INR <AMT> debited from A/c XX0000 to <MERCHANT>. Next payment will be auto debited on 01-Jan-27.')
  arrive('INR 299.00 debited from A/c XX0000 to SWIGGY. Next payment will be auto debited on 01-Jan-27.', 5)
  arrive('INR 298.00 debited from A/c XX1111 at NETFLIX. Next plan of INR 298.00 will be auto debited on 02-Jan-27.', 4)
  arrive('INR 297.00 will be auto debited from A/c XX0000 on 01-Jan-27 for SWIGGY.', 3)
  expect(await scan()).toEqual({ added: [], waiting: [298, 299] })
})

describe('what the user set in Settings › Merchants', () => {
  it('is followed: a chosen category from the first spend on, and Always ask whatever Rose has learned', async () => {
    const garage = await addMerchant('Demo Garage')
    const swiggy = await knowSwiggy()
    await setMerchantCategorySetting(local.db, garage, { categoryId: BILLS })
    await setMerchantCategorySetting(local.db, swiggy, 'always-ask')
    arrive(card('655.00', 'DEMO GARAGE'), 3)
    arrive(card('120.00', 'SWIGGY'), 2)
    expect(await scan()).toEqual({ added: [[655, 'Bills']], waiting: [120] })
    // It is asked about with what Rose has learned to start from.
    expect(await fetchReviewQueue()).toMatchObject([{ sure: null, guessId: FOOD }])

    await setMerchantCategorySetting(local.db, swiggy, 'automatic')
    expect(await scan()).toEqual({ added: [[120, 'Food']], waiting: [] })
  })

  it('goes before what Rose has learned, also when it is Other', async () => {
    const swiggy = await knowSwiggy()
    await setMerchantCategorySetting(local.db, swiggy, { categoryId: OTHER })
    arrive(card('263.00', 'SWIGGY'), 2)
    expect(await scan()).toEqual({ added: [[263, 'Other']], waiting: [] })
  })

  it('is Automatic for a merchant that only has a category from earlier spends', async () => {
    const garage = await addMerchant('Demo Garage')
    await local.db.insert(merchantCategoryGroups).values({ merchantId: garage, categoryId: SHOPPING })
    arrive(card('655.00', 'DEMO GARAGE'), 2)
    expect(await scan()).toEqual({ added: [], waiting: [655] })
  })

  it('is Automatic again once its category is deleted: nothing is filed under Other by itself', async () => {
    const garage = await addMerchant('Demo Garage')
    await setMerchantCategorySetting(local.db, garage, { categoryId: SHOPPING })
    const [{ id: pets }] = await local.db.insert(categories).values({ name: 'Pets' }).returning()
    const kennel = await addMerchant('Demo Kennel')
    await setMerchantCategorySetting(local.db, kennel, { categoryId: pets })
    await deleteCategory(pets)
    arrive(card('655.00', 'DEMO GARAGE'), 2)
    arrive(card('90.00', 'DEMO KENNEL'), 1)
    expect(await scan()).toEqual({ added: [[655, 'Shopping']], waiting: [90] })
  })
})

describe('after a change to a merchant', () => {
  it('finds a renamed merchant by the name in its messages', async () => {
    await renameMerchant(local.db, await knowSwiggy(), 'Food orders')
    arrive(card('263.00', 'SWIGGY'), 2)
    expect(await scan()).toEqual({ added: [[263, 'Food']], waiting: [] })
    expect(await additions()).toMatchObject([{ merchantName: 'Food orders' }])
  })

  it('sends both names of combined merchants to the one that is left', async () => {
    const swiggy = await knowSwiggy()
    await mergeMerchants(local.db, swiggy, await addMerchant('INSTAMART'))
    arrive(card('263.00', 'SWIGGY'), 3)
    arrive(card('410.00', 'INSTAMART'), 2)
    expect(await scan()).toEqual({
      added: [
        [410, 'Food'],
        [263, 'Food'],
      ],
      waiting: [],
    })
    expect(new Set((await local.db.select().from(transactions)).map(({ merchantId }) => merchantId))).toEqual(
      new Set([swiggy])
    )
  })

  it('leaves a removed name alone: its spends wait, and it is not asked about again', async () => {
    const swiggy = await knowSwiggy()
    await renameMerchant(local.db, swiggy, 'Food orders')
    await removeMerchantAlias(local.db, 'swiggy', swiggy)
    arrive(card('263.00', 'SWIGGY'), 2)
    expect(await scan()).toEqual({ added: [], waiting: [263] })
    const known = await loadKnownMerchants(local.db)
    expect(known.find('swiggy')).toBeNull()
    expect(known.suggest('swiggy')).toEqual([])
  })

  it('has a result and an Undo that are still right', async () => {
    const swiggy = await knowSwiggy()
    const instamart = await addMerchant('INSTAMART')
    await setMerchantCategorySetting(local.db, instamart, { categoryId: SHOPPING })
    arrive(card('263.00', 'SWIGGY'), 3)
    arrive(card('410.00', 'INSTAMART'), 2)
    await scan()
    const before = await getExpenseStats(local.db)

    await mergeMerchants(local.db, swiggy, instamart)
    await renameMerchant(local.db, swiggy, 'Food orders')
    expect(await additions()).toMatchObject([
      { amount: 410, merchantName: 'Food orders', categoryName: 'Shopping' },
      { amount: 263, merchantName: 'Food orders', categoryName: 'Food' },
    ])
    expect(await getExpenseStats(local.db)).toEqual(before)

    await takeBackScanned(local.db, await addedIds())
    expect(await outcome()).toEqual({ added: [], waiting: [410, 263] })
    expect(await getExpenseStats(local.db)).toEqual({ total: 525, count: 3 })
    expect((await fetchReviewQueue()).map(({ sure }) => sure?.categoryId)).toEqual([SHOPPING, SHOPPING])
  })
})

it('adds a spend whose message has the bank’s standing advice, or a merchant called "Returned", but none that came back', async () => {
  await past(await addMerchant('Returned Soldier Cafe'), [
    [120, FOOD],
    [310, FOOD],
    [95, FOOD],
  ])
  const advice = 'If not initiated by you, call 0000. Bank never requests OTP.'
  await addFormat(`INR <AMT> debited from A/c XX0000 to <MERCHANT> on 18-Aug-26. ${advice}`)
  arrive(`INR 201.00 debited from A/c XX0000 to RETURNED SOLDIER CAFE on 19-Aug-26. ${advice}`, 5)
  arrive(`INR 202.00 debited from A/c XX0000 to RETURNED SOLDIER CAFE on 19-Aug-26 was returned. ${advice}`, 4)
  expect(await scan()).toEqual({ added: [[201, 'Food']], waiting: [202] })
})
