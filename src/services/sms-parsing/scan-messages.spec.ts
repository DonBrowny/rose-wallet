import {
  categories,
  merchantAliases,
  merchantAliasRejections,
  merchantCategoryGroups,
  merchants,
  patterns,
  patternSmsGroup,
  scanLinks,
  screenshots,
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
import { undoSaveExpense } from '@/services/database/save-expense'
import { planScanReminders } from '@/services/reminders/plan-scan-reminders'
import * as patternsRepository from '@/services/database/patterns-repository'
import { countReviewedFormats } from '@/services/database/patterns-repository'
import * as smsRepository from '@/services/database/sms-messages-repository'
import * as ledgerRepository from '@/services/database/transactions-repository'
import {
  deleteTransaction,
  fetchScanAdditions,
  fetchScanLinks,
  getExpenseStats,
  takeBackScanned,
  takeBackSpends,
} from '@/services/database/transactions-repository'
import { importStatement } from '@/services/statement-import/import-statement'
import { undoStatementImport } from '@/services/statement-import/undo-statement-import'
import { loadKnownMerchants } from '@/services/transaction-ingest/known-merchants'
import { saveExpenseAnswered } from '@/test-utils/save-answered'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { eq, inArray } from 'drizzle-orm'
import { Platform } from 'react-native'
import { checkSMSPermission, readSMS, type SMSMessage } from 'rose-sms-reader'
import { findMoreSpends } from './more-spends'
import { draftFormats } from './draft-formats'
import { PatternDiscoveryService } from './pattern-discovery-service'
import { fetchReviewQueue, fetchSkippedSpends } from './review-queue'
import { scanMessages } from './scan-messages'
import { settleFormats } from './self-approval'

// From the phone's inbox to the ledger, on a real database. Only the native reader is replaced.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('rose-sms-reader', () => ({
  isAvailable: jest.fn(async () => true),
  checkSMSPermission: jest.fn(),
  readSMS: jest.fn(),
}))
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))
jest.mock('@/services/reminders/plan-scan-reminders', () => ({ planScanReminders: jest.fn(async () => {}) }))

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

/** ICICI's UPI debit: the merchant stands beside the date. */
const iciciUpi = (amount: string, date: string, merchant: string, ref: string) =>
  `ICICI Bank Acct XX000 debited for Rs ${amount} on ${date}; ${merchant} credited. UPI:${ref}. Call 18002662 for dispute. SMS BLOCK 000 to 5676700.`
const ICICI_UPI_FORMAT = iciciUpi('<AMT>', '09-May-26', '<MERCHANT>', '600000000001')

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

  it('learns from the recent expenses, and asks once the user has moved what it filed (#284)', async () => {
    const swiggy = await addMerchant('Swiggy')
    await past(swiggy, [
      [120, FOOD],
      [310, FOOD],
      [95, FOOD],
      [150, FOOD],
      [210, FOOD],
    ])
    await past(swiggy, [[999, SHOPPING]], { occurredAt: new Date(NOW - 730 * DAY) })
    arrive(card('263.00', 'SWIGGY'), 10)
    expect(await scan()).toEqual({ added: [[263, 'Food']], waiting: [] })

    const [added] = await local.db.select().from(transactions).where(eq(transactions.amount, 263))
    await local.db.update(transactions).set({ categoryId: SHOPPING }).where(eq(transactions.id, added.id))
    arrive(card('187.00', 'SWIGGY'), 5)
    // Added is still what the scan before added, where the user moved it.
    expect(await scan()).toEqual({ added: [[263, 'Shopping']], waiting: [187] })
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

    // The newest: one older expense elsewhere would not mix them (#284).
    await past(namesake, [[60, BILLS]], { occurredAt: new Date(NOW - MINUTE) })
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

  it('is a spend of another day, in a format whose merchant stands beside the date (#275)', async () => {
    await knowSwiggy()
    await addFormat(ICICI_UPI_FORMAT)
    arrive(iciciUpi('263.00', '17-Aug-26', 'SWIGGY', '612345678901'), 2)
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

  it('is a payment that says "has been reversed" beside its merchant, though its format is approved (#275)', async () => {
    await knowSwiggy()
    await addFormat(ICICI_UPI_FORMAT)
    arrive(iciciUpi('263.00', '17-Aug-26', 'has been reversed SWIGGY', '612345678901'), 3)
    arrive(iciciUpi('264.00', '17-Aug-26', 'SWIGGY has been reversed', '612345678902'), 2)
    await scan()
    expect(await additions()).toEqual([])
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

  // Also when the app is killed meanwhile: tools/device-data/spends-cut-short.spec.ts.
  it('are all added when there are many', async () => {
    await knowSwiggy()
    for (let index = 0; index < 120; index += 1) arrive(card(`${1000 + index}.00`, 'SWIGGY'), 200 - index)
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
    const saved = await saveExpenseAnswered({
      smsId: spend.smsId,
      smsDate: spend.date,
      smsSender: spend.sender,
      smsBody: spend.body,
      merchantName: spend.merchantRaw,
      categoryName: 'Food',
      isCategoryPicked: false,
      amount: spend.amount,
    })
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

describe('messages an ignored format held back before #279', () => {
  // Synthetic: the bank's transfer between the user's own accounts, alike to its UPI payment (0.9).
  const transfer = (amount: string, ref: string) =>
    `Sent Rs.${amount}\nFrom HDFC Bank A/C *0000\nTo A/C *1111\nOn 18/08/26\nRef ${ref}\nNot You?\nCall 00000000000`
  const TRANSFER_FORMAT =
    'Sent Rs.<AMT>\nFrom HDFC Bank A/C *0000\nTo A/C <MERCHANT>\nOn 18/08/26\nRef 000000000009\nNot You?\nCall 00000000000'

  const heldBack = async () =>
    (
      await local.db
        .select({ id: smsMessages.id })
        .from(smsMessages)
        .where(eq(smsMessages.matchStatus, 'format-ignored'))
    ).length

  /** The messages as the old rule left them: every one alike to the ignored format held back. */
  async function heldBackByTheOldRule() {
    await addFormat(TRANSFER_FORMAT, 'rejected')
    arrive(upi('263.00', 'SWIGGY', '000000000001'), 3)
    arrive(upi('410.00', 'LEAF CAFE', '000000000002'), 2)
    arrive(transfer('5,000.00', '000000000003'), 1)
    await scan()
    // Before #281 a scan drafted nothing, and a held-back message is drafted from never (toCandidates).
    await local.db.delete(patternSmsGroup)
    await local.db.delete(patterns).where(eq(patterns.status, 'needs-review'))
    await local.db.update(smsMessages).set({ matchStatus: 'format-ignored' })
    expect(await heldBack()).toBe(3)
  }

  it('stay held back while no approved format reads them, and the transfer stays held back for good', async () => {
    await heldBackByTheOldRule()
    await addFormat(UPI_FORMAT, 'needs-review')

    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await heldBack()).toBe(3)
  })

  it('come back to wait once an approved format reads them, never added by a scan though Rose is sure, and a second scan frees nothing', async () => {
    await heldBackByTheOldRule()
    await knowSwiggy()
    await addFormat(UPI_FORMAT)
    const before = await local.db.select().from(transactions)

    expect(await scan()).toEqual({ added: [], waiting: [410, 263] })
    expect(await heldBack()).toBe(1)
    const swiggy = (await fetchReviewQueue()).find(({ amount }) => amount === 263)
    expect(swiggy?.sure).toMatchObject({ categoryId: FOOD })
    expect((await scan()).waiting).toEqual([410, 263])
    expect(await heldBack()).toBe(1)
    expect(await local.db.select().from(transactions)).toEqual(before)
  })

  it('are freed the same by a scan that was cut short and run again', async () => {
    await heldBackByTheOldRule()
    await addFormat(UPI_FORMAT)
    // The first write of the scan is the one that gives them back.
    jest.spyOn(local.db, 'update').mockImplementationOnce((() => {
      throw new Error('killed')
    }) as never)

    await expect(scanMessages()).rejects.toThrow('killed')
    expect(await heldBack()).toBe(3)

    expect(await scan()).toEqual({ added: [], waiting: [410, 263] })
    expect(await heldBack()).toBe(1)
  })

  it('stay held back when a format that has nothing to do with them is approved (#279 review)', async () => {
    await heldBackByTheOldRule()
    await addFormat(ICICI_UPI_FORMAT, 'needs-review')
    const [{ id }] = await local.db.select().from(patterns).where(eq(patterns.extractionPattern, ICICI_UPI_FORMAT))

    await setMessageFormatStatus(id, 'approved')

    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await heldBack()).toBe(3)
  })

  it('come back to wait, and are not added, when the format that reads them is approved on Message formats', async () => {
    await heldBackByTheOldRule()
    await knowSwiggy()
    await addFormat(UPI_FORMAT, 'needs-review')
    const [{ id }] = await local.db.select().from(patterns).where(eq(patterns.extractionPattern, UPI_FORMAT))

    await setMessageFormatStatus(id, 'approved')

    expect(await scan()).toEqual({ added: [], waiting: [410, 263] })
    expect(await heldBack()).toBe(1)
  })

  it('stay held back by another ignored format when one is no longer ignored (Undo of "Format ignored")', async () => {
    await heldBackByTheOldRule()
    // A second ignored format, alike to the UPI payments, whose template reads none of them.
    const other = UPI_FORMAT.replace('To <MERCHANT>', 'To wallet <MERCHANT>')
    await addFormat(other, 'rejected')
    const [transfer] = await local.db.select().from(patterns).where(eq(patterns.status, 'rejected'))

    await setMessageFormatStatus(transfer.id, 'needs-review')

    // The other ignored format is alike to all three, as the old rule held them back: they stay.
    expect(await heldBack()).toBe(3)
    expect(await scan()).toEqual({ added: [], waiting: [] })
  })

  it('come back as they were on Undo of "Format ignored" when no other ignored format is alike', async () => {
    await heldBackByTheOldRule()
    const [transfer] = await local.db.select().from(patterns).where(eq(patterns.status, 'rejected'))

    await setMessageFormatStatus(transfer.id, 'needs-review')

    expect(await heldBack()).toBe(0)
    // The user brought the format back: nothing of the old rule is left, so none is marked taken back.
    const marked = await local.db.select().from(smsMessages).where(eq(smsMessages.takenBack, true))
    expect(marked).toEqual([])
    expect(await scan()).toEqual({ added: [], waiting: [5000, 410, 263] })
  })

  it('are not added a second time when the spend is in the ledger already', async () => {
    await heldBackByTheOldRule()
    const swiggy = await knowSwiggy()
    await local.db.insert(transactions).values({
      amount: 263,
      type: 'debit',
      merchantId: swiggy,
      categoryId: FOOD,
      source: 'manual',
      occurredAt: new Date(NOW - 3 * MINUTE),
    })
    const before = await local.db.select().from(transactions)
    await addFormat(UPI_FORMAT)

    expect(await scan()).toEqual({ added: [], waiting: [410, 263] })
    expect(await local.db.select().from(transactions)).toEqual(before)
  })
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
    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: true })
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

describe('scan reminders (#294)', () => {
  it('plans them again after a read of the inbox, and takes the reminder out of the shade', async () => {
    jest.mocked(planScanReminders).mockClear()
    await scan()

    expect(planScanReminders).toHaveBeenCalledTimes(1)
    expect(planScanReminders).toHaveBeenCalledWith({ clearShade: true })
  })

  it('plans nothing when the read failed or without SMS access: the reminder still stands', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.mocked(planScanReminders).mockClear()
    jest.mocked(readSMS).mockRejectedValueOnce(new Error('no cursor'))
    await scanMessages()
    jest.mocked(checkSMSPermission).mockResolvedValue({ granted: false, canAskAgain: true, message: '' })
    await scanMessages()

    expect(planScanReminders).not.toHaveBeenCalled()
  })

  it('keeps how late a scan that added something was: the read before it', async () => {
    await knowSwiggy()
    await scan()
    const firstRead = storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)
    expect(storage.contains(MMKV_KEYS.SMS.LAST_ADDING_SCAN_READ_BEFORE)).toBe(false)

    at(NOW + 12 * DAY)
    arrive(card('263.00', 'SWIGGY'), 1)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: true })
    expect(storage.getNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_READ_BEFORE)).toBe(firstRead)
  })

  it('leaves it to the scan that added, when a later one adds nothing', async () => {
    await knowSwiggy()
    await scan()
    const firstRead = storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)
    at(NOW + 12 * DAY)
    arrive(card('263.00', 'SWIGGY'), 1)
    await scan()

    at(NOW + 13 * DAY)
    await scan()
    expect(storage.getNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_READ_BEFORE)).toBe(firstRead)
  })

  it('keeps the read before the first start of a scan cut short, which goes on as the same scan', async () => {
    await knowSwiggy()
    await scan()
    const firstRead = storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)
    at(NOW + 12 * DAY)
    arrive(card('263.00', 'SWIGGY'), 1)
    jest.spyOn(ledgerRepository, 'insertSmsTransactions').mockRejectedValueOnce(new Error('closed'))
    await expect(scanMessages()).rejects.toThrow('closed')

    at(NOW + 12 * DAY + 60_000)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: true })
    expect(storage.getNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_READ_BEFORE)).toBe(firstRead)
  })
})

describe('how a scan went', () => {
  it('says that it added nothing when an earlier one did', async () => {
    await knowSwiggy()
    arrive(card('263.00', 'SWIGGY'), 3)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: true })
    at(NOW + MINUTE)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: false })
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
    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: true })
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
    expect(await scanMessages()).toEqual({ inbox: 'failed', hasResult: false })
    jest.mocked(checkSMSPermission).mockResolvedValue({ granted: false, canAskAgain: true, message: '' })
    expect(await scanMessages()).toEqual({ inbox: 'off', hasResult: false })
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

describe('the message of a payment Rose already has', () => {
  const REF = '987654321012'
  const GROCER = 'Demo Grocer'

  /** An expense with that reference, as a screenshot brings it: with no bank and no account. */
  async function record(more: Partial<NewTransaction> = {}) {
    const [known] = await local.db.select().from(merchants).where(eq(merchants.name, GROCER))
    const [{ id }] = await local.db
      .insert(transactions)
      .values({
        amount: 345,
        type: 'debit',
        source: 'screenshot',
        merchantId: known?.id ?? (await addMerchant(GROCER)),
        categoryId: BILLS,
        occurredAt: new Date(NOW - 5 * MINUTE),
        refNumber: REF,
        ...more,
      })
      .returning()
    return id
  }
  const row = async (id: number) => (await local.db.select().from(transactions).where(eq(transactions.id, id)))[0]
  const statuses = async () => (await local.db.select().from(smsMessages)).map(({ matchStatus }) => matchStatus)
  const linked = () => fetchScanLinks(local.db, new Date(storage.getNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT) ?? 0))
  const undoAll = async () =>
    takeBackScanned(
      local.db,
      await addedIds(),
      (await linked()).map(({ smsId }) => smsId)
    )

  it.each(['screenshot', 'statement', 'manual', 'sms', 'email'] as const)(
    'is linked to it when a %s brought it, and only the blanks are filled',
    async (source) => {
      const id = await record({ source, updatedAt: new Date(NOW - DAY) })
      const before = await row(id)
      arrive(upi('345.00', 'SOME OTHER NAME', REF, '4321'), 2)

      expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: true })
      expect(await outcome()).toEqual({ added: [], waiting: [] })
      expect(await linked()).toEqual([{ smsId: 1, transactionId: id }])
      expect(await statuses()).toEqual(['matched'])
      // The merchant and the category stay, and it does not count as a use of the category.
      expect(await row(id)).toEqual({ ...before, smsId: 1, bank: 'HDFC', account: '4321' })
      expect(await local.db.select().from(merchants)).toHaveLength(1)
      expect((await getExpenseStats(local.db)).count).toBe(1)
    }
  )

  it.each(['approved', 'needs-review', undefined] as const)(
    'is linked whatever the user said about its format (%s), and belongs to that format, or to the one it drafts (#281)',
    async (status) => {
      await record()
      // The one in use from the start is of another bank.
      const formats = await local.db.select().from(patterns)
      if (status) await addFormat(UPI_FORMAT, status)
      arrive(upi('345.00', 'DEMO GROCER', REF), 2)
      expect(await scan()).toEqual({ added: [], waiting: [] })
      expect(await linked()).toHaveLength(1)
      // Without a format of its own, the scan drafts one from it (#281).
      const own = [{ patternId: formats.length + 1, smsId: 1 }]
      expect(await local.db.select().from(patternSmsGroup)).toMatchObject(own)
      expect(await local.db.select().from(patternSmsGroup)).toHaveLength(own.length)
    }
  )

  it('overwrites no bank, account or message of the expense, and leaves its screenshot', async () => {
    arrive(card('99.00', 'NEW SHOP'), 9)
    await scan()
    const id = await record({ bank: 'Demo Bank', account: '9999', smsId: 1 })
    const box = { x: 0, y: 0, width: 1, height: 1 }
    const shot = { transactionId: id, file: 'a', width: 1, height: 1, crop: box, marks: {}, reading: '', app: 'gpay' }
    await local.db.insert(screenshots).values(shot as typeof screenshots.$inferInsert)
    const before = await row(id)
    arrive(upi('345.00', 'DEMO GROCER', REF), 2)

    await scan()
    expect(await linked()).toHaveLength(1)
    expect(await row(id)).toEqual(before)
    expect(await local.db.select().from(screenshots)).toMatchObject([shot])
    await undoAll()
    expect(await row(id)).toEqual(before)
    expect(await local.db.select().from(screenshots)).toMatchObject([shot])
  })

  const MESSAGE = upi('345.00', 'DEMO GROCER', REF)
  it.each<[string, Partial<NewTransaction>[], string?]>([
    ['the amount differs by a paisa', [{ amount: 345.01 }]],
    ['the money came in', [{ type: 'credit' }]],
    ['the expense has no reference', [{ refNumber: null }]],
    ['the message has no reference', [{}], card('345.00', 'DEMO GROCER')],
    ['the message has two references', [{}], `${MESSAGE}\nUPI Ref 123456789012`],
    ['the references differ in the last digit', [{ refNumber: '987654321013' }]],
    ['the user deleted the expense', [{ deletedAt: new Date(NOW) }]],
    ['two expenses have the reference', [{}, {}]],
    ['another one has it that is a year older', [{}, { occurredAt: new Date(NOW - 365 * DAY) }]],
    ['another one has it that was deleted', [{}, { deletedAt: new Date(NOW) }]],
    ['another one has it with another amount', [{}, { amount: 10 }]],
    ['money that came back has it too', [{}, { type: 'credit' }]],
    ['it is a move between own accounts', [{ isTransfer: true }]],
    ['the expense is four days older', [{ occurredAt: new Date(NOW - 4 * DAY) }]],
    ['the expense has no merchant, and the message names one', [{ merchantId: null }]],
    ['the message says that the money came back', [{}], `${MESSAGE}\nThis payment has been reversed`],
    ['the message says that the payment is on hold', [{}], `${MESSAGE}\nThis payment is on hold`],
    [
      'the reference is that of an NEFT transfer, which one transfer of many payments can share',
      [{ refNumber: 'HDFCN52026081800001' }],
      'INR 345.00 debited from A/c XX0000 to DEMO GROCER on 18-Aug-26. NEFT UTR HDFCN52026081800001',
    ],
  ])('waits when %s', async (_, expenses, message = MESSAGE) => {
    for (const expense of expenses) await record(expense)
    arrive(message, 2)
    const before = await ledger()

    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: false })
    expect(await outcome()).toEqual({ added: [], waiting: [345] })
    expect(await ledger()).toEqual(before)
    expect(await local.db.select().from(scanLinks)).toEqual([])
  })

  it.each([
    `Rs.345.00 credited to your A/c XX4321 on 19-08-26 towards UPI txn paid to DEMO GROCER. UPI Ref ${REF}`,
    `Dear Customer, Rs.345.00 is credited back to A/c XX4321 for UPI txn debited on 18-08-26. UPI Ref ${REF}`,
    `Rs.345.00 transferred to your A/c XX1111 on 18-08-26 from DEMO USER. UPI Ref ${REF}`,
    `Received Rs.345.00 in your A/c XX1111 sent by DEMO USER on 18-08-26. UPI Ref ${REF}`,
  ])('is no spend when it says that the money came back, or came in (#271): %s', async (message) => {
    await record()
    arrive(message, 2)
    const before = await ledger()
    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await ledger()).toEqual(before)
    expect(await linked()).toEqual([])
    // It stays stored as money in, for taking a refund off its spend (#288).
    expect(await local.db.select({ matchStatus: smsMessages.matchStatus }).from(smsMessages)).toEqual([
      { matchStatus: 'unmatched' },
    ])
  })

  it('is linked when it says that the payee was credited', async () => {
    await record()
    arrive(`ICICI Bank Acct XX321 debited for Rs 345.00 on 18-Aug-26; DEMO GROCER credited. UPI Ref ${REF}.`, 2)
    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await linked()).toHaveLength(1)
  })

  it('is linked to an expense that has parts: it has the reference, and the whole amount', async () => {
    const id = await record()
    await record({ parentId: id, refNumber: null, amount: 100 })
    arrive(MESSAGE, 2)
    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await linked()).toEqual([{ smsId: 1, transactionId: id }])
  })

  it.each(['the Add of one card', 'the Add of an offer'])(
    'waits again when %s that brought the expense is undone after the scan',
    async (what) => {
      const before = await ledger()
      arrive(upi('345.00', 'DEMO GROCER', REF), 9)
      await scan()
      const [spend] = await fetchReviewQueue()
      const saved = await saveExpenseAnswered({
        smsId: spend.smsId,
        smsDate: spend.date,
        smsSender: spend.sender,
        smsBody: spend.body,
        merchantName: spend.merchantRaw,
        categoryName: 'Food',
        isCategoryPicked: false,
        amount: spend.amount,
      })
      arrive(`Paid Rs.345.00 to DEMO GROCER with Demo Wallet on 18-08-26. Txn ID ${REF}.`, 2)
      at(NOW + MINUTE)
      expect(await scan()).toEqual({ added: [], waiting: [] })
      expect(await linked()).toHaveLength(1)

      if (what === 'the Add of one card') await undoSaveExpense(saved)
      else await takeBackSpends(local.db, [saved.transactionId])
      expect((await outcome()).waiting).toEqual([345, 345])
      expect((await ledger()).transactions).toEqual(before.transactions)
      expect(await local.db.select().from(scanLinks)).toEqual([])

      // The user took the payment back, so no scan adds or links it again.
      at(NOW + 2 * MINUTE)
      expect(await scan()).toEqual({ added: [], waiting: [345, 345] })
    }
  )

  it('waits when the expense is a part of another one', async () => {
    await record({ parentId: await record({ refNumber: null, amount: 1000 }) })
    arrive(MESSAGE, 2)
    expect(await scan()).toEqual({ added: [], waiting: [345] })
  })

  it('is linked when neither the expense nor the message names a merchant', async () => {
    await record({ merchantId: null })
    arrive(`Rs.345.00 debited from a/c **1234 on 18-08-26. UPI Ref ${REF}`, 2)
    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await linked()).toHaveLength(1)
  })

  it('has a reference with zeros in front that Rose keeps without them', async () => {
    await record({ refNumber: '12345678901' })
    arrive(upi('345.00', 'DEMO GROCER', '012345678901'), 2)
    expect(await scan()).toEqual({ added: [], waiting: [] })
  })

  it.each([
    ['took back', (smsId: number) => smsRepository.returnSmsToReview(local.db, [smsId]), [345, 345]],
    ['skipped', (smsId: number) => smsRepository.updateSmsMatchStatusByIds([smsId], 'skipped'), [345]],
  ])('waits when the user %s it, and so does another one with its reference', async (_, leave, waiting) => {
    arrive(MESSAGE, 9)
    await scan()
    await leave(1)
    await record()
    arrive(`${MESSAGE}.`, 2)
    expect(await scan()).toEqual({ added: [], waiting })
    expect(await linked()).toEqual([])
  })

  it('comes twice, from its bank and from a wallet: both are linked, and Undo takes both off', async () => {
    const id = await record()
    const before = await ledger()
    arrive(`Paid Rs.345.00 to DEMO GROCER with Demo Wallet on 18-08-26. Txn ID ${REF}.`, 4)
    arrive(upi('345.00', 'DEMO GROCER', REF, '4321'), 3)
    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await linked()).toEqual([
      { smsId: 1, transactionId: id },
      { smsId: 2, transactionId: id },
    ])
    // The first is the expense's message, and the second has the account that the first did not name.
    expect(await row(id)).toMatchObject({ smsId: 1, account: '4321' })

    await undoAll()
    expect(await ledger()).toEqual(before)
    expect((await outcome()).waiting).toEqual([345, 345])
  })

  it('waits when the payment is one that this scan adds, also when it goes on after it was cut short', async () => {
    await knowSwiggy()
    await addFormat(UPI_FORMAT)
    arrive(upi('70.00', 'SWIGGY', REF), 4)
    arrive(upi('70.00', 'SWIGGY', REF, '1111'), 3)
    const real = ledgerRepository.insertSmsTransactions
    jest.spyOn(ledgerRepository, 'insertSmsTransactions').mockImplementationOnce(async (...args) => {
      await real(...args)
      throw new Error('closed')
    })
    await expect(scanMessages()).rejects.toThrow('closed')
    expect(await scan()).toEqual({ added: [[70, 'Food']], waiting: [70] })
    expect(await linked()).toEqual([])

    // For the next scan it is an expense as any other.
    at(NOW + MINUTE)
    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await linked()).toHaveLength(1)
  })

  it('is taken back with what the scan added: everything is as it was, and no scan links it again', async () => {
    await knowSwiggy()
    const id = await record({ bank: 'Demo Bank' })
    arrive(MESSAGE, 5)
    arrive(card('263.00', 'SWIGGY'), 3)
    arrive(upi('346.00', 'DEMO GROCER', REF), 2)
    const before = await ledger()

    expect(await scan()).toEqual({ added: [[263, 'Food']], waiting: [346] })
    const [{ smsId }] = await linked()
    expect(await row(id)).toMatchObject({ smsId, bank: 'Demo Bank', account: '0000' })

    await undoAll()
    expect(await ledger()).toEqual(before)
    expect(await linked()).toEqual([])
    expect(await local.db.select().from(scanLinks)).toEqual([])
    expect(await outcome()).toEqual({ added: [], waiting: [346, 263, 345] })

    at(NOW + DAY)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: false })
    expect(await ledger()).toEqual(before)
    // The user can still say that it is the one.
    const [spend] = (await fetchReviewQueue()).filter(({ amount }) => amount === 345)
    const saved = await saveExpenseAnswered({
      smsId: spend.smsId,
      smsDate: spend.date,
      smsSender: spend.sender,
      smsBody: spend.body,
      merchantName: spend.merchantRaw,
      categoryName: 'Food',
      isCategoryPicked: false,
      amount: spend.amount,
    })
    expect(saved).toMatchObject({ kind: 'linked', transactionId: id })
  })

  it('stays linked when only what the scan added is moved to the review', async () => {
    await knowSwiggy()
    await record()
    arrive(MESSAGE, 5)
    arrive(card('263.00', 'SWIGGY'), 3)
    await scan()
    await takeBackScanned(local.db, await addedIds())
    expect(await outcome()).toEqual({ added: [], waiting: [263] })
    expect(await linked()).toHaveLength(1)
  })

  it('is not part of the result once its expense was deleted', async () => {
    const id = await record()
    arrive(MESSAGE, 5)
    await scan()
    await deleteTransaction(local.db, id)
    expect(await linked()).toEqual([])
    expect((await outcome()).waiting).toEqual([])
  })

  it.each(['before', 'after'])(
    'is linked once when the scan was cut short %s the write, and is told of',
    async (when) => {
      const id = await record()
      arrive(MESSAGE, 5)
      const real = ledgerRepository.insertSmsTransactions
      jest.spyOn(ledgerRepository, 'insertSmsTransactions').mockImplementationOnce(async (...args) => {
        if (when === 'after') await real(...args)
        throw new Error('closed')
      })
      await expect(scanMessages()).rejects.toThrow('closed')
      expect(await statuses()).toEqual([when === 'after' ? 'matched' : 'unmatched'])

      at(NOW + DAY)
      expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: true })
      expect(await linked()).toEqual([{ smsId: 1, transactionId: id }])
      expect(await local.db.select().from(scanLinks)).toHaveLength(1)
      expect(storage.contains(MMKV_KEYS.SMS.UNFINISHED_SCAN_AT)).toBe(false)
    }
  )

  it('waits again when the statement that brought the payment is undone, and is linked again with the next import', async () => {
    const statement = {
      template: { id: 'example-bank', name: 'Example Bank', bank: 'Example Bank' },
      fileName: 'august.xls',
      rows: [
        {
          rowIndex: 1,
          date: '2026-08-18',
          amount: 345,
          type: 'debit' as const,
          narration: `UPI/DR/${REF}/DEMO GROCER/EXMP/payee@okexmp/Payment`,
          ref: '',
        },
      ],
      meta: { accountNumber: '4321' },
    }
    const options = { encryptNarration: (plain: string) => plain }
    const { importId } = await importStatement(local.db, statement, options)
    arrive(MESSAGE, 5)
    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await linked()).toHaveLength(1)

    await undoStatementImport(local.db, importId)
    expect(await outcome()).toEqual({ added: [], waiting: [345] })
    expect(await local.db.select().from(scanLinks)).toEqual([])

    await importStatement(local.db, statement, options)
    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect(await linked()).toHaveLength(1)
  })
})

describe('message formats drafted by Scan SMS (#281)', () => {
  // Synthetic: a UPI debit, and money in, each in a wording no format has yet.
  const credit = (amount: string, from: string) =>
    `Rs.${amount} credited to HDFC Bank A/c XX0000 on 18-08-26 by ${from}. Avl Bal Rs.9,000.00 -HDFC Bank`
  const formats = () => local.db.select().from(patterns).orderBy(patterns.id)
  const linksOf = async () =>
    (await local.db.select().from(patternSmsGroup)).map(({ patternId, smsId }) => [patternId, smsId])

  beforeEach(async () => {
    // An empty database: no format at all.
    await local.db.delete(patterns)
  })

  it('stores the formats of the messages it read, each to review, and adds nothing because of them', async () => {
    await knowSwiggy()
    arrive(upi('263.00', 'SWIGGY', '600000000001'), 9)
    arrive(upi('480.00', 'DEMO GROCER', '600000000002'), 6)
    arrive(credit('5,000.00', 'DEMO EMPLOYER'), 3)

    expect(await scan()).toEqual({ added: [], waiting: [480, 263] })

    const stored = await formats()
    expect(stored.map(({ status, type }) => [status, type])).toEqual([
      ['needs-review', 'debit'],
      ['needs-review', 'credit'],
    ])
    expect(stored[0].extractionPattern).toContain('To <MERCHANT>')
    // Getting started: a drafted format is not a reviewed one.
    expect(await countReviewedFormats()).toBe(0)
    // Every message has its format, once.
    expect((await linksOf()).sort()).toEqual([
      [stored[0].id, 1],
      [stored[0].id, 2],
      [stored[1].id, 3],
    ])
    // The cards of this scan are read with the new format.
    expect((await fetchReviewQueue()).map(({ patternId, merchantRaw }) => [patternId, merchantRaw])).toEqual([
      [stored[0].id, 'DEMO GROCER'],
      [stored[0].id, 'SWIGGY'],
    ])
  })

  it('shows no money in as a spend after it', async () => {
    arrive(credit('5,000.00', 'DEMO EMPLOYER'), 6)
    arrive(credit('750.00', 'DEMO FRIEND'), 3)

    expect(await scan()).toEqual({ added: [], waiting: [] })
    expect((await formats()).map(({ type }) => type)).toEqual(['credit'])
  })

  it('has the Message formats screen show when it drafted: the time of its read', async () => {
    arrive(upi('263.00', 'SWIGGY', '600000000001'), 3)
    await scan()
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)).toBe(NOW)
    expect(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(NOW)
  })

  it('goes on when drafting fails: what it adds and its result stay, and the next scan drafts', async () => {
    await addFormat(UPI_FORMAT)
    await knowSwiggy()
    arrive(upi('263.00', 'SWIGGY', '600000000001'), 9)
    arrive(iciciUpi('480.00', '18-Aug-26', 'DEMO GROCER', '600000000002'), 6)
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const drafting = jest
      .spyOn(patternsRepository, 'insertNewPatterns')
      .mockRejectedValueOnce(new TypeError('Rs.480.00 debited; DEMO GROCER credited'))

    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: true })
    expect(await outcome()).toEqual({ added: [[263, 'Food']], waiting: [480] })
    expect(await formats()).toHaveLength(1)
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)).toBeUndefined()
    // The log names the kind of error, and no message text.
    expect(warn).toHaveBeenCalledWith('Drafting message formats failed:', 'TypeError')
    expect(JSON.stringify(warn.mock.calls)).not.toContain('GROCER')

    drafting.mockRestore()
    at(NOW + DAY)
    expect(await scanMessages()).toEqual({ inbox: 'read', hasResult: false })
    expect(await formats()).toHaveLength(2)
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)).toBe(NOW + DAY)
  })

  it('drafts from messages added or waiting from before, and from none the user skipped', async () => {
    // Before this update, a scan drafted nothing.
    const drafting = jest.spyOn(patternsRepository, 'insertNewPatterns').mockRejectedValue(new Error('before'))
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    arrive(upi('263.00', 'SWIGGY', '600000000001'), 9)
    arrive(upi('480.00', 'DEMO GROCER', '600000000002'), 6)
    arrive(upi('99.00', 'DEMO BOOKS', '600000000003'), 3)
    await scan()
    const [books, grocer, swiggy] = await fetchReviewQueue()
    await saveExpenseAnswered({
      smsId: swiggy.smsId,
      smsDate: swiggy.date,
      smsSender: swiggy.sender,
      smsBody: swiggy.body,
      merchantName: 'Swiggy',
      categoryName: 'Food',
      isCategoryPicked: true,
      amount: 263,
    })
    await smsRepository.updateSmsMatchStatusByIds([books.smsId], 'skipped')

    drafting.mockRestore()
    at(NOW + DAY)
    await scan()

    const [format] = await formats()
    expect(format.status).toBe('needs-review')
    expect((await linksOf()).sort()).toEqual(
      [
        [format.id, grocer.smsId],
        [format.id, swiggy.smsId],
      ].sort()
    )
  })

  it('and a scan on Message formats at the same moment leave one link for each message', async () => {
    arrive(upi('263.00', 'SWIGGY', '600000000001'), 9)
    arrive(upi('480.00', 'DEMO GROCER', '600000000002'), 6)
    // The other scan's messages are stored already: each drafting links what has no format.
    await smsRepository.storeSms(
      [{ sender: 'AD-HDFCBK-S', body: upi('99.00', 'DEMO BOOKS', '600000000003'), date: NOW - 2 * MINUTE }],
      'unmatched'
    )

    await Promise.all([scanMessages(), PatternDiscoveryService.scan(), draftFormats()])

    const links = await linksOf()
    expect(links).toHaveLength(3)
    expect(new Set(links.map(([, smsId]) => smsId)).size).toBe(3)
    expect(await formats()).toHaveLength(1)
  })

  it('that was cut short between a format and its links is finished by the next one', async () => {
    arrive(upi('263.00', 'SWIGGY', '600000000001'), 9)
    arrive(upi('480.00', 'DEMO GROCER', '600000000002'), 6)
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const real = patternsRepository.insertPatternSmsLinks
    // The first call links the messages that have a format (none), the second the new format's.
    const links = jest
      .spyOn(patternsRepository, 'insertPatternSmsLinks')
      .mockImplementationOnce(real)
      .mockRejectedValueOnce(new Error('killed'))
    await scan()
    expect(await formats()).toHaveLength(1)
    expect(await linksOf()).toEqual([])

    links.mockRestore()
    at(NOW + DAY)
    await scan()

    const [format] = await formats()
    expect(await formats()).toHaveLength(1)
    expect((await linksOf()).sort()).toEqual([
      [format.id, 1],
      [format.id, 2],
    ])
  })
})

describe('a format that approves itself after three Adds (#282)', () => {
  // A UPI debit whose format was drafted, and never taught.
  let formatId: number
  const formatOf = async () => {
    const [row] = await local.db.select().from(patterns).where(eq(patterns.id, formatId))
    return [row.status, row.decidedBy]
  }

  /** Adds the waiting spend of this amount as the review does: as Rose read it, and looks at its format again. */
  async function addInReview(amount: number, { merchantName, categoryName = 'Food' } = {} as AddAs) {
    const spend = (await fetchReviewQueue()).find((queued) => queued.amount === amount)!
    const saved = await saveExpenseAnswered({
      smsId: spend.smsId,
      smsDate: spend.date,
      smsSender: spend.sender,
      smsBody: spend.body,
      merchantName: merchantName ?? spend.merchantRaw,
      categoryName,
      isCategoryPicked: true,
      patternId: spend.patternId,
      amount: spend.amount,
    })
    await settleFormats([spend.patternId!])
    return saved
  }
  interface AddAs {
    merchantName?: string
    categoryName?: string
  }

  beforeEach(async () => {
    await addFormat(UPI_FORMAT, 'needs-review')
    formatId = (await local.db.select().from(patterns)).at(-1)!.id
    arrive(upi('120.00', 'DEMO GROCER', '600000000001'), 40)
    arrive(upi('310.00', 'DEMO GROCER', '600000000002'), 30)
    arrive(upi('95.00', 'DEMO GROCER', '600000000003'), 20)
    await scan()
  })

  it('is approved by the third Add, and the next scan adds the fourth by itself', async () => {
    await addInReview(120)
    await addInReview(310)
    expect(await formatOf()).toEqual(['needs-review', null])
    await addInReview(95)
    expect(await formatOf()).toEqual(['approved', 'rose'])
    // A format Rose approved counts for getting started.
    expect(await countReviewedFormats()).toBe(2)

    arrive(upi('64.00', 'DEMO GROCER', '600000000004'), 5)
    at(NOW + MINUTE)
    expect(await scan()).toEqual({ added: [[64, 'Food']], waiting: [] })
  })

  it('brings the offer of more at once, and Undo of the third Add takes the approval and the offer back', async () => {
    arrive(upi('64.00', 'DEMO GROCER', '600000000004'), 10)
    arrive(upi('72.00', 'DEMO GROCER', '600000000005'), 8)
    await scan()
    await addInReview(120)
    await addInReview(310)
    const third = await addInReview(95)
    const merchantId = third.merchantId!
    const [more] = await findMoreSpends(await fetchReviewQueue(), [{ merchantId, amount: 95 }])
    expect(more?.spends.map(({ sms }) => sms.amount).sort()).toEqual([64, 72])

    await undoSaveExpense(third)
    await settleFormats([formatId])
    expect(await formatOf()).toEqual(['needs-review', null])
    expect(await findMoreSpends(await fetchReviewQueue(), [{ merchantId, amount: 95 }])).toEqual([null])
  })

  it('counts Adds from before the update: the first scan after it adds by itself', async () => {
    // Added before this update: nothing looked at the format then.
    for (const amount of [120, 310, 95]) {
      const spend = (await fetchReviewQueue()).find((queued) => queued.amount === amount)!
      await saveExpenseAnswered({
        smsId: spend.smsId,
        smsDate: spend.date,
        smsSender: spend.sender,
        smsBody: spend.body,
        merchantName: spend.merchantRaw,
        categoryName: 'Food',
        isCategoryPicked: true,
        patternId: spend.patternId,
        amount,
      })
    }
    expect(await formatOf()).toEqual(['needs-review', null])

    arrive(upi('64.00', 'DEMO GROCER', '600000000004'), 5)
    at(NOW + MINUTE)
    expect(await scan()).toEqual({ added: [[64, 'Food']], waiting: [] })
    expect(await formatOf()).toEqual(['approved', 'rose'])
  })

  it('stays to review when the user corrected the merchant of one of the three', async () => {
    await addInReview(120)
    await addInReview(310, { merchantName: 'Grocer on 5th' })
    await addInReview(95)
    expect(await formatOf()).toEqual(['needs-review', null])
  })

  describe('once approved, a spend still waits as with a taught format', () => {
    beforeEach(async () => {
      for (const amount of [120, 310, 95]) await addInReview(amount)
      expect(await formatOf()).toEqual(['approved', 'rose'])
      at(NOW + MINUTE)
    })

    it('with Always ask', async () => {
      const [{ id }] = await local.db.select().from(merchants).where(eq(merchants.name, 'DEMO GROCER'))
      await setMerchantCategorySetting(local.db, id, 'always-ask')
      arrive(upi('64.00', 'DEMO GROCER', '600000000004'), 5)
      expect(await scan()).toEqual({ added: [], waiting: [64] })
    })

    it('with a possible duplicate', async () => {
      await past(null, [[64, FOOD]], { occurredAt: new Date(NOW - 10 * MINUTE) })
      arrive(upi('64.00', 'DEMO GROCER', '600000000004'), 5)
      expect(await scan()).toEqual({ added: [], waiting: [64] })
    })

    it('with a reversed payment', async () => {
      arrive(`${upi('64.00', 'DEMO GROCER', '600000000004')} has been reversed`, 5)
      expect((await scan()).added).toEqual([])
    })

    it('with an unknown merchant', async () => {
      arrive(upi('64.00', 'NEW SHOP', '600000000004'), 5)
      expect(await scan()).toEqual({ added: [], waiting: [64] })
    })
  })

  it('is Rose’s again after Undo of Ask me again', async () => {
    for (const amount of [120, 310, 95]) await addInReview(amount)
    const before = await setMessageFormatStatus(formatId, 'needs-review')
    expect(await formatOf()).toEqual(['needs-review', 'user'])

    await setMessageFormatStatus(formatId, 'approved', before)
    expect(await formatOf()).toEqual(['approved', 'rose'])
  })

  it('after Ask me again, stays to review whatever is added', async () => {
    for (const amount of [120, 310]) await addInReview(amount)
    await setMessageFormatStatus(formatId, 'needs-review')
    await addInReview(95)
    arrive(upi('64.00', 'DEMO GROCER', '600000000004'), 5)
    arrive(upi('72.00', 'DEMO GROCER', '600000000005'), 4)
    arrive(upi('81.00', 'DEMO GROCER', '600000000006'), 3)
    await scan()
    for (const amount of [64, 72, 81]) await addInReview(amount)

    expect(await formatOf()).toEqual(['needs-review', 'user'])
  })
})
