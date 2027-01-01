import {
  PATTERN_STATUS,
  patterns,
  SMS_MATCH_STATUS,
  smsMessages,
  TRANSACTION_TYPE,
  type NewPattern,
  type SmsMatchStatus,
} from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { encryptText, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { asc } from 'drizzle-orm'
import { formatDirectionMigration, turnFormatDirections } from './format-direction-migration'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

// Synthetic templates only.
const CREDIT = 'Your A/c XX1234 is credited with Rs.<AMT> on 12-08-26 by <MERCHANT>. Avl Bal Rs.10,000.00'
const DEBIT = 'Your A/c XX1234 is debited with Rs.<AMT> on 12-08-26 to <MERCHANT>. Avl Bal Rs.10,000.00'
// Says no direction: no verb of either.
const UNKNOWN = 'Rs.<AMT> at <MERCHANT> on 12-08-26'
const REVIEWED_AT = new Date(2026, 7, 1, 9)

let local: LocalSqliteDb
let dbFile: string

beforeEach(async () => {
  storage.clearAll()
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
})

afterEach(() => {
  jest.restoreAllMocks()
  local.client.close()
  removeDbFile(dbFile)
  mockDb = undefined
})

async function insertFormat(template: string, status: NewPattern['status'], type: NewPattern['type'], key: number) {
  const groupingPattern = normalizeSMSTemplate(`${key} ${template}`)
  await local.db.insert(patterns).values({
    name: murmurHash32(`${key}:${groupingPattern}`),
    groupingPattern,
    extractionPattern: template,
    type,
    status,
    createdAt: REVIEWED_AT,
    updatedAt: REVIEWED_AT,
  })
}

// A spend and money in that the ignored format of CREDIT, stored as a spend before #270, held back by likeness.
const SPEND = DEBIT.replace('<AMT>', '480.00').replace('<MERCHANT>', 'BOOK NOOK')
const MONEY_IN = CREDIT.replace('<AMT>', '5,000.00').replace('<MERCHANT>', 'RAVI')

async function insertSms(matchStatus: SmsMatchStatus, body = SPEND) {
  await local.db
    .insert(smsMessages)
    .values({ sender: encryptText('AD-DEMOBK-S'), body: encryptText(body), dateTime: REVIEWED_AT, matchStatus })
}

const formats = () =>
  local.db
    .select({ id: patterns.id, type: patterns.type, status: patterns.status, updatedAt: patterns.updatedAt })
    .from(patterns)
    .orderBy(asc(patterns.id))
const smsStatuses = async () =>
  (await local.db.select({ status: smsMessages.matchStatus }).from(smsMessages).orderBy(asc(smsMessages.id))).map(
    ({ status }) => status
  )

/** Formats as a version before #270 stored them: all of them as money out. */
async function formatsFromBefore() {
  await insertFormat(CREDIT, PATTERN_STATUS.NeedsReview, TRANSACTION_TYPE.Debit, 1)
  await insertFormat(CREDIT, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Debit, 2)
  await insertFormat(CREDIT, PATTERN_STATUS.Rejected, TRANSACTION_TYPE.Debit, 3)
  await insertFormat(DEBIT, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Debit, 4)
  await insertFormat(UNKNOWN, PATTERN_STATUS.NeedsReview, TRANSACTION_TYPE.Debit, 5)
}

const AFTER = [
  { id: 1, type: TRANSACTION_TYPE.Credit, status: PATTERN_STATUS.NeedsReview, updatedAt: REVIEWED_AT },
  { id: 2, type: TRANSACTION_TYPE.Credit, status: PATTERN_STATUS.Approved, updatedAt: REVIEWED_AT },
  { id: 3, type: TRANSACTION_TYPE.Credit, status: PATTERN_STATUS.Rejected, updatedAt: REVIEWED_AT },
  { id: 4, type: TRANSACTION_TYPE.Debit, status: PATTERN_STATUS.Approved, updatedAt: REVIEWED_AT },
  { id: 5, type: TRANSACTION_TYPE.Debit, status: PATTERN_STATUS.NeedsReview, updatedAt: REVIEWED_AT },
]

describe('the format direction migration', () => {
  it('gives a format of each status the direction of its template, and keeps its status and review time', async () => {
    await formatsFromBefore()
    expect(await formatDirectionMigration.shouldRun()).toBe(true)

    await formatDirectionMigration.run()

    expect(await formats()).toEqual(AFTER)
    expect(await formatDirectionMigration.shouldRun()).toBe(false)
  })

  it('changes nothing when it runs twice', async () => {
    await formatsFromBefore()
    await insertSms(SMS_MATCH_STATUS.FormatIgnored)
    await turnFormatDirections(local.db as never)
    await insertSms(SMS_MATCH_STATUS.FormatIgnored, MONEY_IN)

    expect(await turnFormatDirections(local.db as never)).toBe(0)

    expect(await formats()).toEqual(AFTER)
    // The second held back message is one a triage held back after the first run: it stays.
    expect(await smsStatuses()).toEqual([SMS_MATCH_STATUS.Unmatched, SMS_MATCH_STATUS.FormatIgnored])
  })

  it('has the link repair run again when it turns a format, and not when it turns none (#276)', async () => {
    storage.set(MMKV_KEYS.PATTERNS.LINK_RULES, 1)
    await insertFormat(DEBIT, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Debit, 1)
    await turnFormatDirections(local.db as never)
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LINK_RULES)).toBe(1)

    await insertFormat(CREDIT, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Debit, 2)
    await turnFormatDirections(local.db as never)
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LINK_RULES)).toBeUndefined()
  })

  it('keeps the direction of a format whose template says none', async () => {
    await insertFormat(UNKNOWN, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Credit, 1)
    expect(await formatDirectionMigration.shouldRun()).toBe(false)
  })

  it('turns a format of money in back into one of spends when its template says so', async () => {
    await insertFormat(DEBIT, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Credit, 1)
    await formatDirectionMigration.run()
    expect((await formats()).map(({ type }) => type)).toEqual([TRANSACTION_TYPE.Debit])
  })

  it('runs again for the rules of #271: a refund that says "debited" turns to money in, "to the beneficiary" stays', async () => {
    const refund = 'Rs.<AMT> is credited back to A/c XX1234 for UPI txn debited on 12-08-26 at <MERCHANT>.'
    const payee = 'Rs.<AMT> has been credited to the beneficiary account of <MERCHANT> on 12-08-26.'
    await insertFormat(refund, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Debit, 1)
    await insertFormat(payee, PATTERN_STATUS.NeedsReview, TRANSACTION_TYPE.Credit, 2)
    await insertFormat(payee, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Debit, 3)
    expect(await formatDirectionMigration.shouldRun()).toBe(true)
    await formatDirectionMigration.run()
    expect((await formats()).map(({ type }) => type)).toEqual([
      TRANSACTION_TYPE.Credit,
      TRANSACTION_TYPE.Credit,
      TRANSACTION_TYPE.Debit,
    ])
    expect(await formatDirectionMigration.shouldRun()).toBe(false)
  })

  it.each([
    'Thank you for using DEMO Bank Card XX1234 for Rs.<AMT> at <MERCHANT> on 12-08-26. Refunds, if any, are credited to the card within 7 days.',
    'Thank you for using DEMO Bank Card XX1234 for Rs.<AMT> at <MERCHANT>. Any refund shall be credited to your card.',
    'INR <AMT> spent on DEMO Bank Card XX1234 at <MERCHANT>. Cashback of Rs.5 credited to your account',
    'Rs.<AMT> sent from your DEMO Bank A/c XX1234 via UPI. Credited to <MERCHANT> account.',
  ])('keeps an approved spend format a spend when a credit in it is not the money: %s', async (template) => {
    await insertFormat(template, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Debit, 1)
    expect(await formatDirectionMigration.shouldRun()).toBe(false)
    await formatDirectionMigration.run()
    expect((await formats()).map(({ type }) => type)).toEqual([TRANSACTION_TYPE.Debit])
  })

  it.each([
    'Rs.<AMT> cashback credited for Card XX1234 used at <MERCHANT> on 12-08-26.',
    'Rs.<AMT> credited to your A/c XX1234 by <MERCHANT>. Available balance in your overdraft account: Rs 50,000.00 Dr',
  ])("keeps a format of money in money in beside #269's wordings: %s", async (template) => {
    await insertFormat(template, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Credit, 1)
    expect(await formatDirectionMigration.shouldRun()).toBe(false)
    await formatDirectionMigration.run()
    expect((await formats()).map(({ type }) => type)).toEqual([TRANSACTION_TYPE.Credit])
  })

  it('gives back what the turned ignored format no longer holds back, when it turns, and none the user skipped (#279)', async () => {
    await formatsFromBefore()
    await insertSms(SMS_MATCH_STATUS.FormatIgnored)
    await insertSms(SMS_MATCH_STATUS.FormatIgnored, MONEY_IN)
    await insertSms(SMS_MATCH_STATUS.Ignored)
    await insertSms(SMS_MATCH_STATUS.Matched)

    await formatDirectionMigration.run()

    // The spend returns; the money in is its format's own, which is still ignored.
    expect(await smsStatuses()).toEqual([
      SMS_MATCH_STATUS.Unmatched,
      SMS_MATCH_STATUS.FormatIgnored,
      SMS_MATCH_STATUS.Ignored,
      SMS_MATCH_STATUS.Matched,
    ])
  })

  it('leaves held back messages alone when no ignored format turns', async () => {
    await insertFormat(CREDIT, PATTERN_STATUS.Approved, TRANSACTION_TYPE.Debit, 1)
    await insertFormat(DEBIT, PATTERN_STATUS.Rejected, TRANSACTION_TYPE.Debit, 2)
    await insertSms(SMS_MATCH_STATUS.FormatIgnored)

    await formatDirectionMigration.run()

    expect(await smsStatuses()).toEqual([SMS_MATCH_STATUS.FormatIgnored])
  })

  it('finishes at the next start after a stop halfway, and loses no held back message', async () => {
    await formatsFromBefore()
    await insertSms(SMS_MATCH_STATUS.FormatIgnored)
    const update = local.db.update.bind(local.db)
    let calls = 0
    jest.spyOn(local.db, 'update').mockImplementation(((table: never) => {
      calls += 1
      // The first format turns, and then it stops, before the messages are given back.
      if (calls === 2) throw new Error('killed')
      return update(table)
    }) as never)

    await expect(formatDirectionMigration.run()).rejects.toThrow('killed')
    expect((await formats()).map(({ type }) => type)).toEqual([
      TRANSACTION_TYPE.Credit,
      TRANSACTION_TYPE.Debit,
      TRANSACTION_TYPE.Debit,
      TRANSACTION_TYPE.Debit,
      TRANSACTION_TYPE.Debit,
    ])
    expect(await smsStatuses()).toEqual([SMS_MATCH_STATUS.FormatIgnored])
    jest.restoreAllMocks()

    expect(await formatDirectionMigration.shouldRun()).toBe(true)
    await formatDirectionMigration.run()
    expect(await formats()).toEqual(AFTER)
    expect(await smsStatuses()).toEqual([SMS_MATCH_STATUS.Unmatched])
  })
})
