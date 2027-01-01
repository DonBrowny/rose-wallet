import {
  PATTERN_STATUS,
  patterns,
  patternSmsGroup,
  smsMessages,
  TRANSACTION_TYPE,
  type PatternStatus,
  type TransactionType,
} from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { encryptText, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { storage } from '@/utils/mmkv/storage'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { asc } from 'drizzle-orm'
import { FORMAT_LINK_RULES, formatLinksMigration, repairFormatLinks } from './format-links-migration'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

// Synthetic messages only: one bank's spend and money in, and its card spend in two wordings.
const debited = (amount: string, merchant: string) =>
  `Your A/c XX1234 is debited with Rs.${amount} on 14-08-26 to ${merchant}. Avl Bal Rs.9,520.00`
const credited = (amount: string, merchant: string) =>
  `Your A/c XX1234 is credited with Rs.${amount} on 14-08-26 by ${merchant}. Avl Bal Rs.9,520.00`
const cardSpend = (verb: 'on' | 'using', amount: string, merchant: string) =>
  `Rs ${amount} spent ${verb} DEMO Bank Card XX1234 at ${merchant} on 14-08-26. Avl Lmt Rs 49,520.00`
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
  jest.restoreAllMocks()
  local.client.close()
  removeDbFile(dbFile)
  mockDb = undefined
})

/** A format grouped by one message and taught on a template, stored as the app stores it. Returns its id. */
async function insertFormat(
  groupedBy: string,
  template: string,
  type: TransactionType,
  status: PatternStatus = PATTERN_STATUS.Approved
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

/** A stored message, linked to a format. Returns the message's id. */
async function insertLinkedSms(body: string, patternId: number, encrypted = true): Promise<number> {
  const [row] = await local.db
    .insert(smsMessages)
    .values({ sender: encryptText('AD-DEMOBK-S'), body: encrypted ? encryptText(body) : body, dateTime: AT })
    .returning({ id: smsMessages.id })
  await local.db.insert(patternSmsGroup).values({ patternId, smsId: row.id, confidence: 0.9 })
  return row.id
}

/** Each message's format, by the message's id. */
async function links(): Promise<Record<number, number>> {
  const rows = await local.db.select().from(patternSmsGroup).orderBy(asc(patternSmsGroup.smsId))
  return Object.fromEntries(rows.map(({ smsId, patternId }) => [smsId, patternId]))
}

describe('the format links migration', () => {
  it('moves an old spend off a format that turned to money in, to the spend format that reads it', async () => {
    const turned = await insertFormat(
      credited('250.00', 'ASHA'),
      credited('<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Credit
    )
    const spends = await insertFormat(debited('99.00', 'LEAF'), debited('<AMT>', '<MERCHANT>'), TRANSACTION_TYPE.Debit)
    const credit = await insertLinkedSms(credited('5,000.00', 'RAVI'), turned)
    const spend = await insertLinkedSms(debited('480.00', 'BOOK NOOK'), turned)

    await formatLinksMigration.run()

    expect(await links()).toEqual({ [credit]: turned, [spend]: spends })
  })

  it('unlinks an old spend when no spend format is alike, so the next scan for formats drafts one', async () => {
    const turned = await insertFormat(
      credited('250.00', 'ASHA'),
      credited('<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Credit
    )
    const credit = await insertLinkedSms(credited('5,000.00', 'RAVI'), turned)
    const spend = await insertLinkedSms(debited('480.00', 'BOOK NOOK'), turned)

    const repairs = await repairFormatLinks(local.db as never)

    expect(repairs).toEqual([{ linkId: 2, patternId: null, confidence: 1 }])
    expect(await links()).toEqual({ [credit]: turned })
    expect(spend).toBe(2)
  })

  it('removes the link of a money-in message from a spend format when there is no money-in format', async () => {
    const spendFormat = await insertFormat(
      debited('99.00', 'LEAF'),
      debited('<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Debit
    )
    await insertLinkedSms(credited('5,000.00', 'RAVI'), spendFormat)
    const spend = await insertLinkedSms(debited('480.00', 'BOOK NOOK'), spendFormat)

    await formatLinksMigration.run()

    expect(await links()).toEqual({ [spend]: spendFormat })
  })

  it('moves a message to the format that reads it from the more alike one that can’t', async () => {
    const spentOn = await insertFormat(
      cardSpend('on', '250.00', 'BOOK NOOK'),
      cardSpend('on', '<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Debit
    )
    const spentUsing = await insertFormat(
      `${cardSpend('using', '99.00', 'LEAF')} -DEMO BANK`,
      cardSpend('using', '<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Debit
    )
    const using = await insertLinkedSms(cardSpend('using', '480.00', 'BOOK NOOK'), spentOn)
    const on = await insertLinkedSms(cardSpend('on', '75.00', 'TEA STALL'), spentOn)
    // Read by none: it stays with the most alike one.
    const unread = await insertLinkedSms(`${cardSpend('on', '75.00', 'TEA STALL')} has been reversed`, spentOn)

    await formatLinksMigration.run()

    expect(await links()).toEqual({ [using]: spentUsing, [on]: spentOn, [unread]: spentOn })
  })

  it('leaves a message without a direction, one of an ignored format, and one it can’t decrypt as they are', async () => {
    const spendFormat = await insertFormat(
      debited('99.00', 'LEAF'),
      debited('<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Debit
    )
    const ignored = await insertFormat(
      cardSpend('on', '250.00', 'BOOK NOOK'),
      cardSpend('on', '<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Debit,
      PATTERN_STATUS.Rejected
    )
    const noDirection = await insertLinkedSms('Rs.480.00 at BOOK NOOK on 14-08-26', spendFormat)
    const held = await insertLinkedSms(cardSpend('using', '480.00', 'BOOK NOOK'), ignored)
    const unreadable = await insertLinkedSms(credited('5,000.00', 'RAVI'), spendFormat, false)

    expect(await repairFormatLinks(local.db as never)).toEqual([])

    expect(await links()).toEqual({ [noDirection]: spendFormat, [held]: ignored, [unreadable]: spendFormat })
  })

  it('moves a message off an ignored format that no longer holds it back, to the approved format that reads it (#279)', async () => {
    const approved = await insertFormat(
      cardSpend('using', '99.00', 'LEAF'),
      cardSpend('using', '<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Debit
    )
    const ignored = await insertFormat(
      cardSpend('on', '250.00', 'BOOK NOOK'),
      cardSpend('on', '<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Debit,
      PATTERN_STATUS.Rejected
    )
    const freed = await insertLinkedSms(cardSpend('using', '480.00', 'BOOK NOOK'), ignored)
    const own = await insertLinkedSms(cardSpend('on', '75.00', 'TEA STALL'), ignored)

    await formatLinksMigration.run()

    expect(await links()).toEqual({ [freed]: approved, [own]: ignored })
  })

  it('keeps a message with its ignored format while a format in use that reads it is not approved yet', async () => {
    await insertFormat(
      cardSpend('using', '99.00', 'LEAF'),
      cardSpend('using', '<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Debit,
      PATTERN_STATUS.NeedsReview
    )
    const ignored = await insertFormat(
      cardSpend('on', '250.00', 'BOOK NOOK'),
      cardSpend('on', '<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Debit,
      PATTERN_STATUS.Rejected
    )
    const held = await insertLinkedSms(cardSpend('using', '480.00', 'BOOK NOOK'), ignored)

    expect(await repairFormatLinks(local.db as never)).toEqual([])
    expect(await links()).toEqual({ [held]: ignored })
  })

  it('runs once for each version of the rules, and changes nothing the second time', async () => {
    const turned = await insertFormat(
      credited('250.00', 'ASHA'),
      credited('<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Credit
    )
    await insertLinkedSms(debited('480.00', 'BOOK NOOK'), turned)
    expect(formatLinksMigration.shouldRun()).toBe(true)

    await formatLinksMigration.run()

    expect(formatLinksMigration.shouldRun()).toBe(false)
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LINK_RULES)).toBe(FORMAT_LINK_RULES)
    expect(await repairFormatLinks(local.db as never)).toEqual([])
    storage.set(MMKV_KEYS.PATTERNS.LINK_RULES, FORMAT_LINK_RULES - 1)
    expect(formatLinksMigration.shouldRun()).toBe(true)
  })

  it('finishes at the next start when it stops halfway', async () => {
    const turned = await insertFormat(
      credited('250.00', 'ASHA'),
      credited('<AMT>', '<MERCHANT>'),
      TRANSACTION_TYPE.Credit
    )
    const spends = await insertFormat(debited('99.00', 'LEAF'), debited('<AMT>', '<MERCHANT>'), TRANSACTION_TYPE.Debit)
    const first = await insertLinkedSms(debited('480.00', 'BOOK NOOK'), turned)
    const second = await insertLinkedSms(debited('75.00', 'TEA STALL'), turned)
    const update = local.db.update.bind(local.db)
    let writes = 0
    jest.spyOn(local.db, 'update').mockImplementation(((table: typeof patternSmsGroup) => {
      writes += 1
      if (writes === 2) throw new Error('killed')
      return update(table)
    }) as never)

    await expect(formatLinksMigration.run()).rejects.toThrow('killed')
    expect(formatLinksMigration.shouldRun()).toBe(true)
    jest.restoreAllMocks()

    await formatLinksMigration.run()

    expect(await links()).toEqual({ [first]: spends, [second]: spends })
    expect(formatLinksMigration.shouldRun()).toBe(false)
  })
})
