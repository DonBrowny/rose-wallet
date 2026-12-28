import {
  categories,
  merchantAliases,
  merchants,
  SMS_MATCH_STATUS,
  smsMessages,
  transactions,
  type NewTransaction,
  type SmsMatchStatus,
} from '@/db/schema'
import { setMerchantCategorySetting } from '@/services/database/merchants-repository'
import { storeSms } from '@/services/database/sms-messages-repository'
import { ImageReadError } from '@/services/image-reader/image-read-error'
import { readText } from '@/services/image-reader/image-reader'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { writtenLine, writtenReading } from '@/test-utils/written-reading'
import type { ReadPayment } from '@/types/read-payment'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { judgeSharedPayment, readSharedImage, type JudgeOptions } from './judge-shared-payment'

// What Rose does with a payment it read, on a real database: its merchants, its past expenses and its messages.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

const [FOOD, SHOPPING, OTHER] = [1, 2, 3]
const NOW = new Date(2026, 11, 28, 10, 0)
const PAID = new Date(2026, 11, 28, 9, 12)
const REFERENCE = '609218852764'

const PAYMENT: ReadPayment = {
  app: 'gpay',
  amount: 480,
  merchant: 'Blue Tokai Coffee',
  date: PAID,
  status: 'completed',
  direction: 'paid',
  reference: REFERENCE,
  bank: 'HDFC Bank',
  account: '4321',
  marks: {},
  crop: { x: 0, y: 0, width: 10, height: 10 },
  reading: {},
  doubts: [],
  isSure: true,
}

let dbFile: string
let local: LocalSqliteDb

beforeEach(async () => {
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  await local.db.insert(categories).values([
    { id: FOOD, name: 'Food' },
    { id: SHOPPING, name: 'Shopping' },
    { id: OTHER, name: 'Other' },
  ])
  await local.db.insert(merchants).values({ id: 1, name: 'Blue Tokai Coffee' })
  await expenses({ amount: 120 }, { amount: 310 }, { amount: 95 })
})

afterEach(() => {
  local.client.close()
  removeDbFile(dbFile)
})

/** Expenses at the merchant for food, a month apart, before this month. */
async function expenses(...rows: Partial<NewTransaction>[]) {
  await local.db.insert(transactions).values(
    rows.map((row, index) => ({
      amount: 480,
      type: 'debit' as const,
      merchantId: 1,
      categoryId: FOOD,
      source: 'manual' as const,
      occurredAt: new Date(2026, 10 - index, 5),
      ...row,
    }))
  )
}

const judge = (payment: Partial<ReadPayment> = {}, options?: JudgeOptions) =>
  judgeSharedPayment(local.db, { ...PAYMENT, ...payment }, NOW, options)
const stepOf = async (payment: Partial<ReadPayment> = {}, options?: JudgeOptions) =>
  (await judge(payment, options)).step.kind

it('adds a payment to a merchant Rose knows, under its usual category', async () => {
  expect(await judge()).toMatchObject({
    step: { kind: 'added' },
    recorded: null,
    sure: { merchantId: 1, categoryId: FOOD },
    guessId: FOOD,
  })
})

describe('Rose is not sure, and the user checks it', () => {
  it('without being sure of what it read, such as the receipt of another app', async () => {
    expect(await stepOf({ app: 'unknown', doubts: ['app', 'layout'], isSure: false })).toBe('check')
  })

  it.each(['Blue Tokai', 'Blue Tokai Coffee Roasters', 'Unknown', ''])(
    'for "%s", which is not a whole name Rose knows',
    async (merchant) => {
      expect(await stepOf({ merchant })).toBe('check')
    }
  )

  it('for a merchant without a usual category', async () => {
    await expenses({ categoryId: SHOPPING, occurredAt: new Date(2026, 5, 1) })
    expect(await judge()).toMatchObject({ step: { kind: 'check' }, sure: null, guessId: null })
  })

  it('for one the user wants to be asked about, starting from what Rose learned', async () => {
    await setMerchantCategorySetting(local.db, 1, 'always-ask')
    expect(await judge()).toMatchObject({ step: { kind: 'check' }, sure: null, guessId: FOOD })
  })
})

it('follows the category the user chose for the merchant, before its past expenses', async () => {
  await setMerchantCategorySetting(local.db, 1, { categoryId: SHOPPING })
  expect(await judge()).toMatchObject({ step: { kind: 'added' }, sure: { categoryId: SHOPPING } })
})

it('knows a merchant by its other names', async () => {
  await local.db.insert(merchantAliases).values({ aliasKey: 'btc koramangala', merchantId: 1 })
  expect(await judge({ merchant: 'BTC KORAMANGALA' })).toMatchObject({
    step: { kind: 'added' },
    sure: { merchantId: 1 },
  })
})

describe('a possible duplicate is never added by itself', () => {
  it.each<[string, Partial<NewTransaction>, string]>([
    ['the same reference, amount and direction', { refNumber: REFERENCE, source: 'sms' }, 'already-in-rose'],
    ['the same reference and another amount', { refNumber: REFERENCE, amount: 7480 }, 'already-recorded'],
    ['one typed for the amount and the day', {}, 'already-recorded'],
    ['one for the amount two days before', { occurredAt: new Date(2026, 11, 26) }, 'already-recorded'],
    ['one the user deleted', { deletedAt: NOW }, 'already-recorded'],
    // A bank and a wallet each give one payment a number of their own.
    ['the merchant, the amount and the day with another reference', { refNumber: '700000000001' }, 'check'],
    ['money back for the same reference', { refNumber: REFERENCE, type: 'credit' }, 'check'],
  ])('%s', async (_, row, step) => {
    await expenses({ occurredAt: PAID, ...row })
    expect(await stepOf()).toBe(step)
  })

  const message = (reference: string, merchant = 'BLUE TOKAI COFFEE') =>
    `Sent Rs.480.00\nFrom HDFC Bank A/C *4321\nTo ${merchant}\nOn 28/12/26\nRef ${reference}\nNot You?\nCall 00000000000`

  async function hasMessage(body: string, status: SmsMatchStatus, takenBack = false) {
    await storeSms([{ sender: 'AD-HDFCBK-S', body, date: PAID.getTime() }], status)
    await local.db.update(smsMessages).set({ takenBack })
  }

  it.each<[string, SmsMatchStatus, boolean]>([
    ['waits for review', SMS_MATCH_STATUS.Unmatched, false],
    ['was skipped', SMS_MATCH_STATUS.Skipped, false],
    ['had its expense taken back', SMS_MATCH_STATUS.Unmatched, true],
  ])('its message %s', async (_, status, takenBack) => {
    await hasMessage(message(REFERENCE), status, takenBack)
    expect(await stepOf()).toBe('check')
    // It is about that payment only.
    expect(await stepOf({ amount: 90, reference: '700000000001' })).toBe('added')
  })

  it('a message that is an expense already does not count twice', async () => {
    await hasMessage(message('700000000009', 'SOMEONE ELSE'), SMS_MATCH_STATUS.Matched)
    expect(await stepOf()).toBe('added')
  })
})

describe('when the user says it is not the recorded one', () => {
  it('goes on as if that one was not there', async () => {
    await expenses({ occurredAt: PAID })
    const { recorded } = await judge()
    expect(await stepOf({}, { answered: recorded })).toBe('added')
    expect(await stepOf({ doubts: ['amount'], isSure: false }, { answered: recorded })).toBe('check')
  })

  it('an answer about another one counts for nothing', async () => {
    await expenses({ occurredAt: PAID })
    const { recorded } = await judge()
    expect(await stepOf({}, { answered: { ...recorded!, id: 99 } })).toBe('already-recorded')
  })

  it('does not add it by itself with a second one that it may be', async () => {
    await expenses({ occurredAt: PAID }, { occurredAt: PAID })
    const { recorded } = await judge()
    expect(await stepOf({}, { answered: recorded })).toBe('check')
  })
})

describe('without an amount', () => {
  const unread = { amount: null, doubts: ['amount' as const], isSure: false }

  it('asks for it, with the category Rose would start from', async () => {
    await expenses({ refNumber: REFERENCE, occurredAt: PAID })
    expect(await judge(unread)).toMatchObject({ step: { kind: 'no-amount' }, recorded: null, guessId: FOOD })
  })

  it('looks for it in Rose once one is typed', async () => {
    expect(await stepOf(unread, { typedAmount: 480 })).toBe('added')
    await expenses({ refNumber: REFERENCE, occurredAt: PAID })
    expect(await stepOf(unread, { typedAmount: 480 })).toBe('already-in-rose')
    expect(await stepOf(unread, { typedAmount: 90 })).toBe('already-recorded')
  })
})

it('compares a payment without a date as one of today, which it is saved as', async () => {
  await expenses({ occurredAt: PAID })
  expect(await stepOf({ date: null, reference: null, doubts: ['date'], isSure: false })).toBe('already-recorded')
})

describe('readSharedImage', () => {
  const RECEIPT = writtenReading([
    { text: 'To Blue Tokai Coffee', y: 400 },
    { text: 'Completed', y: 900 },
    { text: '28 Dec 2026, 9:12 am', y: 1000 },
    { text: 'UPI reference number', y: 1300, x: 100 },
    writtenLine({ text: REFERENCE, y: 1360, x: 100 }),
  ])

  it('gives the image with the payment in it', async () => {
    jest.mocked(readText).mockResolvedValue(RECEIPT)
    expect(await readSharedImage('file:///shared.png', NOW)).toMatchObject({
      image: { uri: 'file:///shared.png', width: RECEIPT.width, height: RECEIPT.height },
      payment: { merchant: 'Blue Tokai Coffee', reference: REFERENCE, amount: null },
    })
  })

  it('tells an image without a payment from one that could not be read', async () => {
    jest.mocked(readText).mockResolvedValue({ width: 100, height: 100, lines: [] })
    expect(await readSharedImage('file:///shared.png', NOW)).toBeNull()

    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.mocked(readText).mockRejectedValue(new ImageReadError('READ_FAILED', 'cut short'))
    expect(await readSharedImage('file:///shared.png', NOW)).toBe('unreadable')
  })
})
