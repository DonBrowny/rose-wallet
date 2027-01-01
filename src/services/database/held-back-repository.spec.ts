import {
  PATTERN_STATUS,
  patterns,
  patternSmsGroup,
  SMS_MATCH_STATUS,
  smsMessages,
  TRANSACTION_TYPE,
  type PatternStatus,
  type TransactionType,
} from '@/db/schema'
import { formatLinksMigration } from '@/services/migrations/format-links-migration'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { encryptText, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { storage } from '@/utils/mmkv/storage'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { asc, eq } from 'drizzle-orm'
import { formatsPrint, releaseHeldBack } from './held-back-repository'
import { isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { MMKV_KEYS } from '@/types/mmkv-keys'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

// Synthetic messages only: one bank's card spend in two wordings, alike, and its money in.
const cardSpend = (verb: 'on' | 'using', amount: string, merchant: string) =>
  `Rs ${amount} spent ${verb} DEMO Bank Card XX1234 at ${merchant} on 14-08-26. Avl Lmt Rs 49,520.00`
const credited = (amount: string, merchant: string) =>
  `Your A/c XX1234 is credited with Rs.${amount} on 14-08-26 by ${merchant}. Avl Bal Rs.9,520.00`
const AT = new Date(2026, 7, 14, 9)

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
  local.client.close()
  removeDbFile(dbFile)
  mockDb = undefined
})

async function insertFormat(
  groupedBy: string,
  template: string,
  status: PatternStatus,
  type: TransactionType = TRANSACTION_TYPE.Debit
): Promise<number> {
  const groupingPattern = normalizeSMSTemplate(groupedBy)
  const [row] = await local.db
    .insert(patterns)
    .values({
      name: murmurHash32(`${template}|${groupingPattern}`),
      groupingPattern,
      extractionPattern: template,
      type,
      status,
      createdAt: AT,
      updatedAt: AT,
    })
    .returning({ id: patterns.id })
  return row.id
}

/** A message held back by the old rule, linked to its ignored format. */
async function insertHeldBack(body: string, patternId: number, encrypted = true): Promise<number> {
  const [row] = await local.db
    .insert(smsMessages)
    .values({
      sender: encryptText('AD-DEMOBK-S'),
      body: encrypted ? encryptText(body) : body,
      dateTime: AT,
      matchStatus: SMS_MATCH_STATUS.FormatIgnored,
    })
    .returning({ id: smsMessages.id })
  await local.db.insert(patternSmsGroup).values({ patternId, smsId: row.id, confidence: 0.9 })
  return row.id
}

const rows = () =>
  local.db
    .select({ id: smsMessages.id, status: smsMessages.matchStatus, takenBack: smsMessages.takenBack })
    .from(smsMessages)
    .orderBy(asc(smsMessages.id))

describe('releaseHeldBack', () => {
  it('gives back a spend to wait (taken back) and money in only unmatched, and keeps what is still held back', async () => {
    await insertFormat(cardSpend('using', '99.00', 'LEAF'), cardSpend('using', '<AMT>', '<MERCHANT>'), 'approved')
    const ignored = await insertFormat(
      cardSpend('on', '250.00', 'BOOK NOOK'),
      cardSpend('on', '<AMT>', '<MERCHANT>'),
      PATTERN_STATUS.Rejected
    )
    const spend = await insertHeldBack(cardSpend('using', '480.00', 'BOOK NOOK'), ignored)
    const own = await insertHeldBack(cardSpend('on', '75.00', 'TEA STALL'), ignored)
    const moneyIn = await insertHeldBack(credited('5,000.00', 'RAVI'), ignored)
    const unreadable = await insertHeldBack(cardSpend('using', '9.00', 'X'), ignored, false)

    expect((await releaseHeldBack(local.db as never)).sort()).toEqual([spend, moneyIn].sort())

    expect(await rows()).toEqual([
      { id: spend, status: SMS_MATCH_STATUS.Unmatched, takenBack: true },
      { id: own, status: SMS_MATCH_STATUS.FormatIgnored, takenBack: false },
      { id: moneyIn, status: SMS_MATCH_STATUS.Unmatched, takenBack: false },
      { id: unreadable, status: SMS_MATCH_STATUS.FormatIgnored, takenBack: false },
    ])
  })

  it('has the links of what returns checked again, so a later release moves them off the ignored format', async () => {
    const approved = await insertFormat(
      cardSpend('using', '99.00', 'LEAF'),
      cardSpend('using', '<AMT>', '<MERCHANT>'),
      'needs-review'
    )
    const ignored = await insertFormat(
      cardSpend('on', '250.00', 'BOOK NOOK'),
      cardSpend('on', '<AMT>', '<MERCHANT>'),
      PATTERN_STATUS.Rejected
    )
    const spend = await insertHeldBack(cardSpend('using', '480.00', 'BOOK NOOK'), ignored)
    await formatLinksMigration.run()
    expect(await releaseHeldBack(local.db as never)).toEqual([])
    expect(formatLinksMigration.shouldRun()).toBe(false)

    // Later the user approves the format that reads it.
    await local.db.update(patterns).set({ status: 'approved' }).where(eq(patterns.id, approved))
    expect(await releaseHeldBack(local.db as never)).toEqual([spend])

    expect(formatLinksMigration.shouldRun()).toBe(true)
    await formatLinksMigration.run()
    const [link] = await local.db.select().from(patternSmsGroup).where(eq(patternSmsGroup.smsId, spend))
    expect(link.patternId).toBe(approved)
  })

  it('reads no message again while the formats are as they were at the last check', async () => {
    const ignored = await insertFormat(
      cardSpend('on', '250.00', 'BOOK NOOK'),
      cardSpend('on', '<AMT>', '<MERCHANT>'),
      PATTERN_STATUS.Rejected
    )
    const held = await insertHeldBack(cardSpend('on', '75.00', 'TEA STALL'), ignored)
    expect(await releaseHeldBack(local.db as never)).toEqual([])

    const select = jest.spyOn(local.db, 'select')
    expect(await releaseHeldBack(local.db as never)).toEqual([])
    expect(select).toHaveBeenCalledTimes(1)
    select.mockRestore()

    // The format is no longer ignored: its message returns as it was, not taken back.
    await local.db.update(patterns).set({ status: 'needs-review' }).where(eq(patterns.id, ignored))
    expect(await releaseHeldBack(local.db as never)).toEqual([held])
    expect(await rows()).toEqual([{ id: held, status: SMS_MATCH_STATUS.Unmatched, takenBack: false }])
  })

  it('has a freed spend whose direction is unknown wait too (taken back)', async () => {
    // Synthetic: a card spend that says neither "debited" nor "spent", and an ignored wording alike to it.
    const txn = (amount: string, merchant: string) => `Txn of INR ${amount} at ${merchant} on card XX0000`
    const declined = (amount: string, merchant: string) => `Txn of INR ${amount} at ${merchant} on card XX0000 declined`
    await insertFormat(txn('99.00', 'LEAF'), txn('<AMT>', '<MERCHANT>'), 'approved')
    const ignored = await insertFormat(
      declined('250.00', 'BOOK NOOK'),
      declined('<AMT>', '<MERCHANT>'),
      PATTERN_STATUS.Rejected
    )
    const body = txn('263.00', 'SWIGGY')
    expect(isTransactionCandidate(body)).toBeNull()
    const spend = await insertHeldBack(body, ignored)

    expect(await releaseHeldBack(local.db as never)).toEqual([spend])
    expect(await rows()).toEqual([{ id: spend, status: SMS_MATCH_STATUS.Unmatched, takenBack: true }])
  })

  it('reads the held-back messages again after an update that changes only the rules', async () => {
    await insertFormat(cardSpend('on', '250.00', 'BOOK NOOK'), cardSpend('on', '<AMT>', '<MERCHANT>'), 'rejected')
    const formats = await local.db.select().from(patterns)
    expect(formatsPrint(formats, 'old')).not.toBe(formatsPrint(formats))

    // Checked last by an older version of the rules.
    storage.set(MMKV_KEYS.PATTERNS.HELD_BACK_CHECKED, formatsPrint(formats, 'old'))
    const select = jest.spyOn(local.db, 'select')
    await releaseHeldBack(local.db as never)
    expect(select).toHaveBeenCalledTimes(2)
    select.mockRestore()
    expect(storage.getString(MMKV_KEYS.PATTERNS.HELD_BACK_CHECKED)).toBe(formatsPrint(formats))
  })
})
