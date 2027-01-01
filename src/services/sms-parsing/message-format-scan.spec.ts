import { PATTERN_STATUS, patterns, patternSmsGroup, SMS_MATCH_STATUS, smsMessages, TRANSACTION_TYPE } from '@/db/schema'
import {
  fetchMessageFormat,
  fetchMessageFormats,
  setMessageFormatStatus,
} from '@/services/database/message-formats-repository'
import * as smsRepository from '@/services/database/sms-messages-repository'
import { updateSmsMatchStatusByIds } from '@/services/database/sms-messages-repository'
import { updateDraftTemplate } from '@/services/database/patterns-repository'
import { formatDirectionMigration } from '@/services/migrations/format-direction-migration'
import { formatLinksMigration } from '@/services/migrations/format-links-migration'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { setEncryptionSecret } from '@/utils/crypto/secure-text'
import { getPatternSamplesByName, setPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
import { eq } from 'drizzle-orm'
import { storage } from '@/utils/mmkv/storage'
import type { SMSMessage } from 'rose-sms-reader'
import { PatternApprovalService } from './pattern-approval-service'
import { PatternDiscoveryService } from './pattern-discovery-service'
import { spendsIn } from './review-queue'
import { getReviewSamples } from './review-samples'
import { SMSService } from './sms-service'
import { SmsSyncService } from './sms-sync-service'

// The whole scan on a real database: only reading the phone's inbox is replaced.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('rose-sms-reader', () => ({}))
jest.mock('./sms-service', () => ({ SMSService: { getTransactionalSMS: jest.fn() } }))

let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date(2026, 7, 18, 6, 2).getTime()

let inbox: SMSMessage[]
let local: LocalSqliteDb
let dbFile: string

// Synthetic messages only.
const upi = (amount: string, merchant: string) =>
  `Rs.${amount} debited from a/c **1234 on 15-08-26 to VPA ${merchant} UPI Ref 987654321098. Avl Bal Rs.3,750.25`
const card = (amount: string, merchant: string) =>
  `INR ${amount} spent on Card XX8891 at ${merchant} on 17-08-26. Avl limit INR 41,220.10`
// Money in, in the layout of `upi`: alike enough to be one format with it (#270).
const upiIn = (amount: string, merchant: string) =>
  `Rs.${amount} credited to a/c **1234 on 15-08-26 by VPA ${merchant} UPI Ref 987654321098. Avl Bal Rs.3,750.25`
// The layout of `upi` with one more word, so its template cannot read it.
const drifted = upi('75.00', 'chai@upi').replace('debited from', 'debited today from')

function arrive(body: string, daysAgo: number, address = 'AD-HDFCBK-S') {
  inbox.push({ id: String(inbox.length), body, address, date: NOW - daysAgo * DAY, read: true, type: 1 })
}

const scan = () => PatternDiscoveryService.scan()
const review = () => SmsSyncService.syncWithQueue({ startTimestamp: 0, endTimestamp: Date.now() })
const readRanges = () => jest.mocked(SMSService.getTransactionalSMS).mock.calls.map(([range]) => range)

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] })
  storage.clearAll()
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  inbox = []
  jest.mocked(SMSService.getTransactionalSMS).mockReset()
  jest.mocked(SMSService.getTransactionalSMS).mockImplementation(async ({ startTimestamp, endTimestamp }) => {
    const sms = inbox.filter((message) => message.date >= startTimestamp && message.date <= endTimestamp)
    return { success: true, sms, totalSMSRead: sms.length, filteredSMSCount: sms.length, errors: [] }
  })
})

afterEach(() => {
  jest.useRealTimers()
  local.client.close()
  removeDbFile(dbFile)
  mockDb = undefined
})

describe('the first scan', () => {
  it('reads the last 60 days and groups the messages into formats, with their count and dates', async () => {
    arrive(upi('250', 'swiggy@icici'), 40)
    arrive(upi('1,500.00', 'zomato@hdfc'), 10)
    arrive(card('2,140.00', 'BIGBASKET'), 1, 'VM-ICICIT-S')
    arrive(upi('99', 'old@upi'), 61)

    expect(await scan()).toEqual({ formatsFound: 2 })

    expect(await fetchMessageFormats()).toEqual([
      expect.objectContaining({
        status: PATTERN_STATUS.NeedsReview,
        sender: 'AD-HDFCBK-S',
        example: upi('1,500.00', 'zomato@hdfc'),
        messages: 2,
        from: new Date(NOW - 40 * DAY),
        to: new Date(NOW - 10 * DAY),
      }),
      expect.objectContaining({ sender: 'VM-ICICIT-S', messages: 1 }),
    ])
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)).toBe(NOW)
  })

  it('keeps no more than three samples of a format to tag', async () => {
    for (const day of [1, 2, 3, 4]) arrive(upi(`${day}00`, `shop${day}@upi`), day)
    await scan()

    const [format] = await fetchMessageFormats()
    const detail = await fetchMessageFormat(format.id)
    expect(detail?.messages).toBe(4)
    expect(getPatternSamplesByName(detail!.name)).toHaveLength(3)
  })

  it('starts three days before SMS review stopped when formats exist from before scans had a time', async () => {
    arrive(upi('250', 'swiggy@icici'), 5)
    await scan()
    storage.remove(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)
    storage.set(MMKV_KEYS.SMS.LAST_READ_AT, NOW - 2 * DAY)

    await scan()

    expect(readRanges()).toEqual([
      { startTimestamp: NOW - 60 * DAY, endTimestamp: NOW },
      { startTimestamp: NOW - 5 * DAY, endTimestamp: NOW },
    ])
  })
})

describe('a rescan', () => {
  beforeEach(async () => {
    arrive(upi('250', 'swiggy@icici'), 5)
    arrive(upi('1,500.00', 'zomato@hdfc'), 4)
    await scan()
  })

  it('reads from three days before the last scan, and finds the formats in the new messages', async () => {
    jest.setSystemTime(NOW + 3 * DAY)
    arrive(card('2,140.00', 'BIGBASKET'), -1, 'VM-ICICIT-S')
    arrive(upi('60', 'chai@upi'), -2)

    expect(await scan()).toEqual({ formatsFound: 1 })

    expect(readRanges()[1]).toEqual({ startTimestamp: NOW - 3 * DAY, endTimestamp: NOW + 3 * DAY })
    expect(await fetchMessageFormats()).toEqual([
      expect.objectContaining({ messages: 3, to: new Date(NOW + 2 * DAY) }),
      expect.objectContaining({ messages: 1, sender: 'VM-ICICIT-S', status: PATTERN_STATUS.NeedsReview }),
    ])

    // An ignored format comes last, however many messages it has.
    const [most] = await fetchMessageFormats()
    await setMessageFormatStatus(most.id, PATTERN_STATUS.Rejected)
    expect((await fetchMessageFormats()).map(({ messages }) => messages)).toEqual([1, 3])
  })

  it('finds a format in messages that SMS review stored first: saved ones too, but none the user skipped', async () => {
    jest.setSystemTime(NOW + 3 * DAY)
    arrive(card('2,140.00', 'BIGBASKET'), -1, 'VM-ICICIT-S')
    arrive('ATM withdrawal of Rs.500 from card XX9876 on 19-08-26 at MG ROAD', -1)
    const { candidates } = await review()
    const [saved, skipped] = candidates.map(({ sms }) => Number(sms.id))
    await updateSmsMatchStatusByIds([saved], 'matched')
    await updateSmsMatchStatusByIds([skipped], 'ignored')

    expect(await scan()).toEqual({ formatsFound: 1 })

    expect(await fetchMessageFormats()).toEqual([
      expect.objectContaining({ messages: 2 }),
      expect.objectContaining({ messages: 1, sender: 'VM-ICICIT-S', status: PATTERN_STATUS.NeedsReview }),
    ])
  })

  it('leaves a format in use as it is, also when it cannot read a new message', async () => {
    const [{ id }] = await fetchMessageFormats()
    const { name } = (await fetchMessageFormat(id))!
    await PatternApprovalService.approve(name, getPatternSamplesByName(name))
    const [inUse] = await fetchMessageFormats()
    const samples = getPatternSamplesByName(name)

    jest.setSystemTime(NOW + 3 * DAY)
    arrive(drifted, -1)
    expect(await scan()).toEqual({ formatsFound: 0 })

    expect(await fetchMessageFormats()).toEqual([
      { ...inUse, messages: 3, to: new Date(NOW + DAY), example: drifted, status: PATTERN_STATUS.Approved },
    ])
    expect(getPatternSamplesByName(name)).toEqual(samples)
  })

  it('counts a message once, however often it is scanned or saved', async () => {
    storage.remove(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)
    await scan()
    await scan()

    expect(await fetchMessageFormats()).toEqual([expect.objectContaining({ messages: 2 })])
    expect(await local.db.select().from(patternSmsGroup)).toHaveLength(2)
  })

  it('reads the messages once when it is asked for twice at the same time', async () => {
    jest.setSystemTime(NOW + DAY)
    arrive(card('2,140.00', 'BIGBASKET'), 0, 'VM-ICICIT-S')

    await Promise.all([scan(), scan()])

    expect(readRanges()).toHaveLength(2)
    expect(await local.db.select().from(patternSmsGroup)).toHaveLength(3)
  })

  it('keeps the time of the last scan when it fails, so nothing is skipped', async () => {
    jest.setSystemTime(NOW + DAY)
    jest.mocked(SMSService.getTransactionalSMS).mockResolvedValueOnce({
      success: false,
      sms: [],
      totalSMSRead: 0,
      filteredSMSCount: 0,
      errors: ['Failed to read SMS'],
    })

    await expect(scan()).rejects.toThrow('Failed to read SMS')
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)).toBe(NOW)
  })
})

describe('an ignored format', () => {
  let id: number

  beforeEach(async () => {
    arrive(upi('250', 'swiggy@icici'), 5)
    arrive(upi('1,500.00', 'zomato@hdfc'), 4)
    await scan()
    ;[{ id }] = await fetchMessageFormats()
    await setMessageFormatStatus(id, PATTERN_STATUS.Rejected)
  })

  it('takes its messages out of the review, and still counts the new ones', async () => {
    arrive(upi('60', 'chai@upi'), 0)

    const { candidates, extracted } = await review()
    await scan()

    expect([...candidates, ...extracted]).toEqual([])
    expect(await fetchMessageFormats()).toEqual([
      expect.objectContaining({ id, status: PATTERN_STATUS.Rejected, messages: 3 }),
    ])
  })

  it('gets every message back with it, but none the user skipped', async () => {
    const [skipped] = await local.db.select().from(smsMessages)
    await updateSmsMatchStatusByIds([skipped.id], 'ignored')
    await review()
    arrive(upi('60', 'chai@upi'), 0)
    await review()

    await setMessageFormatStatus(id, PATTERN_STATUS.NeedsReview)

    expect(await fetchMessageFormats()).toEqual([expect.objectContaining({ id, status: PATTERN_STATUS.NeedsReview })])
    const { extracted, candidates } = await review()
    expect([...extracted, ...candidates].map(({ sms }) => sms.body)).toEqual([
      upi('1,500.00', 'zomato@hdfc'),
      upi('60', 'chai@upi'),
    ])
  })

  it('stays ignored when its messages cannot be given back', async () => {
    await review()
    jest.spyOn(local.db, 'update').mockImplementationOnce(() => {
      throw new Error('disk')
    })

    await expect(setMessageFormatStatus(id, PATTERN_STATUS.NeedsReview)).rejects.toThrow('disk')

    expect(await fetchMessageFormats()).toEqual([expect.objectContaining({ id, status: PATTERN_STATUS.Rejected })])
  })

  it('keeps the messages of another ignored format back', async () => {
    arrive(card('2,140.00', 'BIGBASKET'), 0)
    await scan()
    const other = (await fetchMessageFormats()).find((format) => format.id !== id)!
    await setMessageFormatStatus(other.id, PATTERN_STATUS.Rejected)
    await review()

    await setMessageFormatStatus(id, PATTERN_STATUS.NeedsReview)

    const { extracted, candidates } = await review()
    expect([...extracted, ...candidates]).toHaveLength(2)
  })
})

describe('money in (#270)', () => {
  beforeEach(() => {
    arrive(upi('250', 'swiggy@icici'), 5)
    arrive(upiIn('5,000.00', 'salary@hdfc'), 4)
    arrive(upi('1,500.00', 'zomato@hdfc'), 3)
    arrive(upiIn('300', 'friend@okaxis'), 2)
  })

  it('has formats of its own, which are kept and not offered, and the review has the spends only', async () => {
    expect(await scan()).toEqual({ formatsFound: 1 })

    expect(await fetchMessageFormats()).toEqual([
      expect.objectContaining({ messages: 2, example: upi('1,500.00', 'zomato@hdfc') }),
    ])
    const stored = await local.db.select({ type: patterns.type }).from(patterns).orderBy(patterns.id)
    expect(stored.map(({ type }) => type)).toEqual([TRANSACTION_TYPE.Debit, TRANSACTION_TYPE.Credit])
    expect(spendsIn(await review()).map(({ body }) => body)).toEqual([
      upi('1,500.00', 'zomato@hdfc'),
      upi('250', 'swiggy@icici'),
    ])
  })

  it('stays out of the review when its format is in use, and a spend stays in it when the money-in format is ignored', async () => {
    await scan()
    const [moneyIn] = await local.db.select().from(patterns).where(eq(patterns.type, TRANSACTION_TYPE.Credit))
    await setMessageFormatStatus(moneyIn.id, PATTERN_STATUS.Approved)
    expect(spendsIn(await review())).toHaveLength(2)

    await setMessageFormatStatus(moneyIn.id, PATTERN_STATUS.Rejected)
    const { heldBack } = await review()
    expect(heldBack.map(({ body }) => body)).toEqual([upiIn('5,000.00', 'salary@hdfc'), upiIn('300', 'friend@okaxis')])
    expect(spendsIn(await review())).toHaveLength(2)
  })

  describe('in formats from before #270, which were all stored as spends', () => {
    let moneyInId: number

    beforeEach(async () => {
      await scan()
      ;[{ id: moneyInId }] = await local.db.select().from(patterns).where(eq(patterns.type, TRANSACTION_TYPE.Credit))
      await local.db.update(patterns).set({ type: TRANSACTION_TYPE.Debit }).where(eq(patterns.id, moneyInId))
    })

    it('is offered until the app migrates its format, and its messages are never spends', async () => {
      expect(await fetchMessageFormats()).toHaveLength(2)
      expect(spendsIn(await review())).toHaveLength(2)

      await formatDirectionMigration.run()

      expect(await fetchMessageFormats()).toHaveLength(1)
      expect(spendsIn(await review())).toHaveLength(2)
    })

    it('gives back a spend that its ignored format held back, and that format still holds back money in', async () => {
      // The spend format is gone, so only the ignored money-in format is like the spends.
      const [spendFormat] = await fetchMessageFormats()
      await local.db.delete(patternSmsGroup)
      await local.db.delete(patterns).where(eq(patterns.id, spendFormat.id))
      await setMessageFormatStatus(moneyInId, PATTERN_STATUS.Rejected)
      // Since #279 being alike is not enough: the ignored format's template reads no spend, so none is held back.
      expect(spendsIn(await review())).toHaveLength(2)

      await formatDirectionMigration.run()

      const { heldBack } = await review()
      expect(heldBack.map(({ body }) => body)).toEqual([
        upiIn('5,000.00', 'salary@hdfc'),
        upiIn('300', 'friend@okaxis'),
      ])
      expect(spendsIn(await review()).map(({ body }) => body)).toEqual([
        upi('1,500.00', 'zomato@hdfc'),
        upi('250', 'swiggy@icici'),
      ])
    })

    it('gives money in back that an ignored mixed spend format held, where its link went (#279)', async () => {
      // One format held the spends and the money in, as before #270, and the user ignored it.
      const [spendFormat] = await fetchMessageFormats()
      await local.db.update(patternSmsGroup).set({ patternId: spendFormat.id })
      await local.db.delete(patterns).where(eq(patterns.id, moneyInId))
      await setMessageFormatStatus(spendFormat.id, PATTERN_STATUS.Rejected)
      await local.db.update(smsMessages).set({ matchStatus: SMS_MATCH_STATUS.FormatIgnored })
      await formatLinksMigration.run()

      await scan()

      const rows = await local.db
        .select({ status: smsMessages.matchStatus, type: patterns.type })
        .from(smsMessages)
        .innerJoin(patternSmsGroup, eq(patternSmsGroup.smsId, smsMessages.id))
        .innerJoin(patterns, eq(patterns.id, patternSmsGroup.patternId))
        .orderBy(smsMessages.dateTime)
      expect(rows).toEqual([
        { status: SMS_MATCH_STATUS.FormatIgnored, type: TRANSACTION_TYPE.Debit },
        { status: SMS_MATCH_STATUS.Unmatched, type: TRANSACTION_TYPE.Credit },
        { status: SMS_MATCH_STATUS.FormatIgnored, type: TRANSACTION_TYPE.Debit },
        { status: SMS_MATCH_STATUS.Unmatched, type: TRANSACTION_TYPE.Credit },
      ])
      expect(spendsIn(await review())).toEqual([])
    })
  })
})

describe('a draft without a place for the merchant (#277)', () => {
  // Three wordings in which the generic reader finds no shop: each draft gets its place where the shops differ.
  const towards = (amount: string, name: string) =>
    `Rs.${amount} debited from A/c XX1234 on 15-08-26 towards ${name}. Avl Bal Rs.9,750.00 -DEMO BANK`
  const favour = (amount: string, name: string) =>
    `INR ${amount} debited from a/c XX5678 on 16-08-26 in favour of ${name}. Bal INR 1,000.00`
  const beneficiary = (amount: string, name: string) =>
    `Your Card XX8891 was charged INR ${amount} on 14-08-26 by merchant ${name}. Limit left INR 41,220.10`

  const rows = () => local.db.select().from(patterns).orderBy(patterns.id)
  const links = () => local.db.select().from(patternSmsGroup).orderBy(patternSmsGroup.id)

  /** The draft as a scan made it before #277: the first shop's name as fixed text, and no merchant in its samples. */
  async function asBefore277(id: number) {
    const [row] = await local.db.select().from(patterns).where(eq(patterns.id, id))
    const samples = getPatternSamplesByName(row.name)
    const template = row.extractionPattern.replace('<MERCHANT>', samples[0].merchantRaw)
    await local.db.update(patterns).set({ extractionPattern: template }).where(eq(patterns.id, id))
    setPatternSamplesByName(
      row.name,
      samples.map((sample, at) => ({ ...sample, merchantRaw: at === 0 ? sample.merchantRaw : '' }))
    )
    return template
  }

  beforeEach(async () => {
    arrive(towards('250.00', 'DEMO CAFE'), 5)
    arrive(towards('99.00', 'KAVERI STORES'), 4)
    arrive(favour('1,200.00', 'ZED MART'), 5, 'AD-ICICIB-S')
    arrive(favour('40.00', 'TEA HOUSE'), 4, 'AD-ICICIB-S')
    arrive(beneficiary('500.00', 'CITY GYM'), 5, 'AD-AXISBK-S')
    arrive(beneficiary('75.00', 'BOOK NOOK'), 4, 'AD-AXISBK-S')
    await scan()
  })

  it('is drafted with the place from the start now', async () => {
    const templates = (await rows()).map(({ extractionPattern }) => extractionPattern)
    expect(templates).toHaveLength(3)
    for (const template of templates) expect(template).toContain('<MERCHANT>')
  })

  it('gets one at the next scan, with its samples; its row, its links and its status stay', async () => {
    const [draft] = await rows()
    const old = await asBefore277(draft.id)
    expect(old).not.toContain('<MERCHANT>')
    const before = { links: await links(), row: (await rows())[0] }

    jest.setSystemTime(NOW + DAY)
    await scan()

    const [after] = await rows()
    expect(after).toEqual({ ...before.row, extractionPattern: draft.extractionPattern })
    expect(await links()).toEqual(before.links)
    expect(getPatternSamplesByName(draft.name).map(({ amount, merchantRaw }) => [amount, merchantRaw])).toEqual(
      expect.arrayContaining([
        [expect.any(Number), expect.any(String)],
        [expect.any(Number), expect.any(String)],
      ])
    )
    expect(getPatternSamplesByName(draft.name).every(({ merchantRaw }) => merchantRaw !== '')).toBe(true)
  })

  it('also reads the messages that came since, and counts them once', async () => {
    const [draft] = await rows()
    await asBefore277(draft.id)

    jest.setSystemTime(NOW + DAY)
    arrive(towards('10.00', 'NEW LEAF BOOKS'), 0)
    await scan()

    const detail = await fetchMessageFormat(draft.id)
    expect(detail?.messages).toBe(3)
    expect((await rows())[0].extractionPattern).toContain('towards <MERCHANT>.')
  })

  it('leaves an approved and an ignored format as they were, byte for byte, and their samples too', async () => {
    const [draft, approved, ignored] = await rows()
    await asBefore277(draft.id)
    await asBefore277(approved.id)
    await asBefore277(ignored.id)
    await local.db.update(patterns).set({ status: PATTERN_STATUS.Approved }).where(eq(patterns.id, approved.id))
    await setMessageFormatStatus(ignored.id, PATTERN_STATUS.Rejected)
    const before = await rows()
    const samples = [approved, ignored].map(({ name }) => getPatternSamplesByName(name))

    jest.setSystemTime(NOW + DAY)
    await scan()

    const after = await rows()
    expect(after[0].extractionPattern).toContain('<MERCHANT>')
    expect(after.slice(1)).toEqual(before.slice(1))
    expect([approved, ignored].map(({ name }) => getPatternSamplesByName(name))).toEqual(samples)
  })

  it.each([PATTERN_STATUS.Approved, PATTERN_STATUS.Rejected])(
    'keeps what the user did when it is %s while the scan reads its messages',
    async (status) => {
      const [draft] = await rows()
      const old = await asBefore277(draft.id)
      const tagged = getPatternSamplesByName(draft.name).map((sample) => ({ ...sample, merchantRaw: 'TAGGED' }))
      const read = smsRepository.getSmsOfPattern
      const spy = jest.spyOn(smsRepository, 'getSmsOfPattern').mockImplementation(async (id) => {
        const messages = await read(id)
        // The user's review lands between the scan's read of the draft and its write.
        await setMessageFormatStatus(draft.id, status)
        setPatternSamplesByName(draft.name, tagged)
        return messages
      })
      const [reviewed] = await rows()

      jest.setSystemTime(NOW + DAY)
      await scan()
      spy.mockRestore()

      const [after] = await rows()
      expect(after.status).toBe(status)
      expect(after.extractionPattern).toBe(old)
      expect(after.updatedAt).toEqual((await rows())[0].updatedAt)
      expect(reviewed.extractionPattern).toBe(old)
      expect(getPatternSamplesByName(draft.name)).toEqual(tagged)
    }
  )

  it('updateDraftTemplate() changes no format that is in use or ignored', async () => {
    const [, approved, ignored] = await rows()
    await local.db.update(patterns).set({ status: PATTERN_STATUS.Approved }).where(eq(patterns.id, approved.id))
    await setMessageFormatStatus(ignored.id, PATTERN_STATUS.Rejected)
    const before = await rows()

    await updateDraftTemplate(approved.id, 'changed <AMT> <MERCHANT>')
    await updateDraftTemplate(ignored.id, 'changed <AMT> <MERCHANT>')

    expect(await rows()).toEqual(before)
  })

  it('stays as it is when its messages give no place: it is tried again at each scan, and nothing changes', async () => {
    const [draft] = await rows()
    // One message left: no place can be found.
    const [, second] = await local.db.select().from(patternSmsGroup).where(eq(patternSmsGroup.patternId, draft.id))
    await local.db.delete(patternSmsGroup).where(eq(patternSmsGroup.id, second.id))
    await local.db.update(smsMessages).set({ matchStatus: 'skipped' }).where(eq(smsMessages.id, second.smsId))
    const old = await asBefore277(draft.id)
    const samples = getPatternSamplesByName(draft.name)

    jest.setSystemTime(NOW + DAY)
    await scan()

    expect((await rows())[0].extractionPattern).toBe(old)
    expect(getPatternSamplesByName(draft.name)).toEqual(samples)
  })
})

describe('a format in use that stopped reading its newest messages (#283)', () => {
  // The bank's new words: the layout of `upi` with a word more.
  const newWords = (amount: string, merchant: string) =>
    upi(amount, merchant).replace('debited from', 'debited today from')
  let id: number
  let name: string

  beforeEach(async () => {
    arrive(upi('250.00', 'swiggy@icici'), 9)
    arrive(upi('1,500.00', 'zomato@hdfc'), 8)
    arrive(upi('99.00', 'chai@upi'), 7)
    await scan()
    ;[{ id }] = await fetchMessageFormats()
    name = (await fetchMessageFormat(id))!.name
    await PatternApprovalService.approve(name, getPatternSamplesByName(name))
    jest.setSystemTime(NOW + DAY)
  })

  const stopped = async () => (await fetchMessageFormat(id))!.stoppedReading

  it('says nothing after one or two of the new words, and says it after three', async () => {
    arrive(newWords('75.00', 'tea@upi'), 3)
    arrive(newWords('120.00', 'books@upi'), 2)
    await scan()
    expect(await stopped()).toBe(false)

    arrive(newWords('64.00', 'grocer@upi'), 1)
    await scan()
    expect(await stopped()).toBe(true)
    // The list says it too, and the status stays "In use".
    expect(await fetchMessageFormats()).toEqual([
      expect.objectContaining({ id, status: PATTERN_STATUS.Approved, stoppedReading: true }),
    ])
  })

  it('Redo shows the three newest messages with what Rose reads tagged, and Approve reads all three', async () => {
    arrive(newWords('75.00', 'tea@upi'), 3)
    arrive(newWords('120.00', 'books@upi'), 2)
    arrive(newWords('64.00', 'grocer@upi'), 1)
    await scan()

    const samples = await getReviewSamples(id, name)
    expect(samples.map(({ body, amount }) => [body, amount])).toEqual([
      [newWords('64.00', 'grocer@upi'), 64],
      [newWords('120.00', 'books@upi'), 120],
      [newWords('75.00', 'tea@upi'), 75],
    ])

    await PatternApprovalService.approve(
      name,
      samples.map((sample) => ({ ...sample, merchantRaw: sample.body.match(/VPA (\S+)/)![1] }))
    )
    const [row] = await local.db.select().from(patterns).where(eq(patterns.id, id))
    for (const [amount, merchant] of [
      ['75.00', 'tea@upi'],
      ['120.00', 'books@upi'],
      ['64.00', 'grocer@upi'],
    ])
      expect(extractWithTemplate(row.extractionPattern, newWords(amount, merchant))).toEqual(
        expect.objectContaining({ amount: Number(amount), merchantRaw: merchant })
      )
    // It still refuses a message that says more than those.
    const more = newWords('80.00', 'more@upi').replace('debited today from', 'debited today again from')
    expect(extractWithTemplate(row.extractionPattern, more)).toBeNull()
    expect(await stopped()).toBe(false)
    // The messages that waited are read with it.
    const spends = spendsIn(await review()).filter(({ patternId }) => patternId === id)
    expect(spends.map(({ amount }) => amount).sort((a, b) => a - b)).toEqual([64, 75, 120])
  })

  it.each([PATTERN_STATUS.Rejected, PATTERN_STATUS.NeedsReview])(
    'says nothing of a format that is %s',
    async (status) => {
      arrive(newWords('75.00', 'tea@upi'), 3)
      arrive(newWords('120.00', 'books@upi'), 2)
      arrive(newWords('64.00', 'grocer@upi'), 1)
      await scan()
      await setMessageFormatStatus(id, status)

      expect(await stopped()).toBe(false)
    }
  )

  it('shows its kept examples when it reads its newest messages', async () => {
    const kept = getPatternSamplesByName(name)
    arrive(upi('42.00', 'new@upi'), 1)
    await scan()

    expect(await getReviewSamples(id, name)).toEqual(kept)
  })
})
