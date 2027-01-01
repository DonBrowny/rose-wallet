import { PATTERN_STATUS, patternSmsGroup, smsMessages, transactions } from '@/db/schema'
import { fetchMessageFormats, setMessageFormatStatus } from '@/services/database/message-formats-repository'
import { undoSaveExpense } from '@/services/database/save-expense'
import { updateSmsMatchStatusByIds } from '@/services/database/sms-messages-repository'
import { deleteTransaction } from '@/services/database/transactions-repository'
import { PatternDiscoveryService } from '@/services/sms-parsing/pattern-discovery-service'
import { saveExpenseAnswered } from '@/test-utils/save-answered'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { ReviewTxn } from '@/types/sms-parsing'
import { encryptText, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { Alert, Platform } from 'react-native'
import { checkSMSPermission, readSMS, type SMSMessage } from 'rose-sms-reader'
import { fetchReviewQueue } from './review-queue'
import { scanMessages } from './scan-messages'

// From the phone's inbox to the review, on a real database. Only the native reader is replaced, by one that filters
// as it does: on the date Android stores with the message.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('rose-sms-reader', () => ({
  isAvailable: jest.fn(async () => true),
  checkSMSPermission: jest.fn(async () => ({ granted: true, canAskAgain: true, message: '' })),
  readSMS: jest.fn(),
}))

let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const NOW = new Date(2026, 7, 18, 6, 2, 30, 250).getTime()

let inbox: SMSMessage[]
let local: LocalSqliteDb
let dbFile: string

// Synthetic messages only.
const upi = (amount: string, merchant: string) =>
  `Rs.${amount} debited from a/c **0000 on 15-08-26 to VPA ${merchant} UPI Ref 000000000001. Avl Bal Rs.100.00`

/** Android stores a message, with this date. */
function store(body: string, date: number) {
  inbox.push({ id: String(inbox.length + 1), body, address: 'AD-HDFCBK-S', date, read: false, type: 1 })
}

const at = (time: number) => jest.setSystemTime(time)
/** Scans the messages, and gives what waits then. */
async function scanned() {
  const { inbox: read } = await scanMessages()
  return { inbox: read, spends: await fetchReviewQueue() }
}
const amounts = async () => (await scanned()).spends.map(({ amount }) => amount)
const add = (txn: ReviewTxn) =>
  saveExpenseAnswered({
    smsId: txn.smsId,
    smsDate: txn.date,
    smsSender: txn.sender,
    smsBody: txn.body,
    merchantName: txn.merchantRaw,
    categoryName: 'Food & dining',
    isCategoryPicked: false,
    amount: txn.amount,
  })

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] })
  jest.replaceProperty(Platform, 'OS', 'android')
  storage.clearAll()
  setEncryptionSecret('test-secret')
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  mockDb = local.db
  inbox = []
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

describe('a message stored after a read, with a date before it', () => {
  it('reaches the review when Android was slow to store it', async () => {
    await scanned()

    at(NOW + 12 * SECOND)
    store(upi('250', 'late@upi'), NOW - 2 * SECOND)

    expect(await amounts()).toEqual([250])
  })

  // Some messages apps may date a message by when the bank sent it, and a phone that was off gets it much later.
  it('reaches the review when it is dated two days earlier', async () => {
    await scanned()

    at(NOW + HOUR)
    store(upi('250', 'late@upi'), NOW - 2 * DAY)

    expect(await amounts()).toEqual([250])
  })

  it('is found by the scan for message formats too', async () => {
    await PatternDiscoveryService.scan()

    at(NOW + 12 * SECOND)
    store(upi('250', 'late@upi'), NOW - 2 * SECOND)

    expect(await PatternDiscoveryService.scan()).toEqual({ formatsFound: 1 })
  })
})

describe('a phone whose clock was wrong', () => {
  it('has its messages read after the clock is set back, however far ahead it was', async () => {
    at(NOW + 90 * DAY)
    await scanned()

    store(upi('250', 'first@upi'), NOW + MINUTE)
    store(upi('99', 'second@upi'), NOW + 5 * DAY)
    at(NOW + 10 * DAY)

    expect(await amounts()).toEqual([99, 250])
    store(upi('60', 'third@upi'), NOW + 10 * DAY + MINUTE)
    at(NOW + 10 * DAY + HOUR)
    expect(await amounts()).toEqual([60, 99, 250])
  })

  it('has its messages read when the app is opened only after the wrong time has passed', async () => {
    at(NOW + DAY)
    await scanned()

    store(upi('250', 'first@upi'), NOW + HOUR)
    at(NOW + 2 * DAY)

    expect(await amounts()).toEqual([250])
  })

  it('has its messages read after the clock is set forward', async () => {
    await scanned()
    // The clock was a day slow when this one came.
    store(upi('250', 'first@upi'), NOW - DAY)
    at(NOW + HOUR)

    expect(await amounts()).toEqual([250])
  })

  it('scans for message formats after the clock is set back', async () => {
    at(NOW + 90 * DAY)
    await PatternDiscoveryService.scan()
    store(upi('250', 'first@upi'), NOW + MINUTE)
    at(NOW + 10 * DAY)

    expect(await PatternDiscoveryService.scan()).toEqual({ formatsFound: 1 })
  })
})

describe('a message that is read again', () => {
  let txn: ReviewTxn

  beforeEach(async () => {
    store(upi('250', 'shop@upi'), NOW - MINUTE)
    ;[txn] = (await scanned()).spends
  })

  /** Reads the inbox three more times, and checks that each read had the message in it. */
  async function readAgain(): Promise<number[][]> {
    const queues: number[][] = []
    for (const later of [MINUTE, HOUR, DAY]) {
      at(NOW + later)
      queues.push(await amounts())
      expect((await jest.mocked(readSMS).mock.results.at(-1)?.value).messages).toHaveLength(1)
    }
    expect(await local.db.select().from(smsMessages)).toHaveLength(1)
    return queues
  }

  it('waits in the review once', async () => {
    expect(await readAgain()).toEqual([[250], [250], [250]])
  })

  it('stays out of the review once added, and is one expense', async () => {
    await add(txn)

    expect(await readAgain()).toEqual([[], [], []])
    expect(await local.db.select().from(transactions)).toHaveLength(1)
  })

  it('stays out of the review once marked "Not an expense"', async () => {
    await updateSmsMatchStatusByIds([txn.smsId], 'ignored')

    expect(await readAgain()).toEqual([[], [], []])
  })

  it('waits in the review once after its Add is undone', async () => {
    await undoSaveExpense(await add(txn))

    expect(await readAgain()).toEqual([[250], [250], [250]])
    expect(await local.db.select().from(transactions)).toHaveLength(0)
  })

  it('stays out of the review once its expense is deleted', async () => {
    const { transactionId } = await add(txn)
    await deleteTransaction(local.db, transactionId)

    expect(await readAgain()).toEqual([[], [], []])
    expect(await local.db.select().from(transactions)).toHaveLength(1)
  })

  it('stays out of the review once it is matched with an expense from a statement', async () => {
    await local.db.insert(transactions).values({
      amount: 250,
      type: 'debit',
      occurredAt: new Date(NOW),
      source: 'statement',
      refNumber: '000000000001',
    })
    expect(await add(txn)).toMatchObject({ kind: 'linked' })

    expect(await readAgain()).toEqual([[], [], []])
    expect(await local.db.select().from(transactions)).toHaveLength(1)
  })

  it('stays out of the review while its format is ignored', async () => {
    await PatternDiscoveryService.scan()
    const [{ id }] = await fetchMessageFormats()
    await setMessageFormatStatus(id, PATTERN_STATUS.Rejected)

    expect(await readAgain()).toEqual([[], [], []])
  })

  // Version 1.2.4 and older stored no hash, and the date is kept without its milliseconds.
  it('stays out of the review when an old version of the app stored it', async () => {
    // Scan SMS linked it to the format it drafted (#281).
    await local.db.delete(patternSmsGroup)
    await local.db.delete(smsMessages)
    await local.db.insert(smsMessages).values({
      sender: encryptText(txn.sender),
      body: encryptText(txn.body),
      dateTime: new Date(txn.date),
      matchStatus: 'matched',
    })

    expect(await readAgain()).toEqual([[], [], []])
  })
})

// Android allows a message with no text or no sender, whatever the reader's types say.
it('reads past a message with no text or no sender, and stores neither', async () => {
  store(upi('250', 'shop@upi'), NOW - MINUTE)
  store(upi('99', 'nobody@upi'), NOW - MINUTE)
  store('', NOW - MINUTE)
  Object.assign(inbox[1], { address: null })
  Object.assign(inbox[2], { body: null })

  expect(await amounts()).toEqual([250])
  expect(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(NOW)
  // Scan SMS drafted its format (#281): the scan for formats finds none more.
  expect(await PatternDiscoveryService.scan()).toEqual({ formatsFound: 0 })
  expect(await fetchMessageFormats()).toEqual([expect.objectContaining({ messages: 1 })])
  expect(await local.db.select().from(smsMessages)).toHaveLength(1)
})

it('stores a message once when two scans, which are one read, and a scan for formats overlap in time', async () => {
  store(upi('250', 'shop@upi'), NOW - MINUTE)
  store(upi('99', 'other@upi'), NOW - MINUTE)
  // Each read gets its messages only once both have asked.
  let release = () => {}
  const bothAsked = new Promise<void>((resolve) => (release = resolve))
  jest.mocked(readSMS).mockClear()
  jest.mocked(readSMS).mockImplementation(async () => {
    if (jest.mocked(readSMS).mock.calls.length === 2) release()
    await bothAsked
    return { messages: inbox }
  })

  const [first, second, scan] = await Promise.all([amounts(), amounts(), PatternDiscoveryService.scan()])

  expect(first.sort()).toEqual([250, 99])
  expect(second.sort()).toEqual([250, 99])
  expect(scan).toEqual({ formatsFound: 1 })
  expect(await local.db.select().from(smsMessages)).toHaveLength(2)
  expect(await fetchMessageFormats()).toEqual([expect.objectContaining({ messages: 2 })])
})

it('leaves the last-read time alone when the messages cannot be stored, and the next read has them', async () => {
  await scanned()
  at(NOW + HOUR)
  store(upi('250', 'shop@upi'), NOW + MINUTE)
  jest.spyOn(local.db, 'insert').mockImplementationOnce(() => {
    throw new Error('disk')
  })

  await expect(scanned()).rejects.toThrow('disk')
  expect(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(NOW)

  at(NOW + 2 * HOUR)
  expect(await amounts()).toEqual([250])
  expect(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(NOW + 2 * HOUR)
})

describe('a read of the inbox that fails', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  const failNextRead = () => jest.mocked(readSMS).mockRejectedValueOnce(new Error('Android gave no messages'))

  // The first read reaches a month back, or 60 days for the scan: no later read does.
  it('loses no message for the review when it is the first one', async () => {
    store(upi('250', 'old@upi'), NOW - 20 * DAY)
    failNextRead()
    expect(await scanned()).toEqual({ spends: [], inbox: 'failed' })

    at(NOW + HOUR)
    expect(await amounts()).toEqual([250])
  })

  it('loses no message for the scan when it is the first one', async () => {
    store(upi('250', 'old@upi'), NOW - 50 * DAY)
    failNextRead()
    await expect(PatternDiscoveryService.scan()).rejects.toThrow('Android gave no messages')
    expect(storage.contains(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)).toBe(false)

    at(NOW + HOUR)
    expect(await PatternDiscoveryService.scan()).toEqual({ formatsFound: 1 })
  })

  it('loses no message when reads keep failing for longer than the overlap', async () => {
    await scanned()
    await PatternDiscoveryService.scan()
    store(upi('250', 'shop@upi'), NOW + MINUTE)
    for (let day = 1; day <= 10; day++) {
      at(NOW + day * DAY)
      failNextRead()
      expect(await scanned()).toMatchObject({ inbox: 'failed' })
      failNextRead()
      await expect(PatternDiscoveryService.scan()).rejects.toThrow()
    }

    at(NOW + 11 * DAY)
    expect(await amounts()).toEqual([250])
    // Scan SMS drafted its format (#281).
    expect(await fetchMessageFormats()).toEqual([expect.objectContaining({ messages: 1 })])
    expect(await PatternDiscoveryService.scan()).toEqual({ formatsFound: 0 })
  })

  // The permission stays granted then, so there is nothing for the user to allow.
  it('is one too when Android blocks it with the permission still granted, not access that is off', async () => {
    store(upi('250', 'shop@upi'), NOW - MINUTE)
    const blocked = Object.assign(new Error('Android blocks the reading of SMS messages'), { code: 'READ_BLOCKED' })
    jest.mocked(readSMS).mockRejectedValueOnce(blocked).mockRejectedValueOnce(blocked)

    expect(await scanned()).toEqual({ spends: [], inbox: 'failed' })
    await expect(PatternDiscoveryService.scan()).rejects.toThrow('Android blocks')
    expect(storage.contains(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(false)
    expect(storage.contains(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)).toBe(false)

    expect(await amounts()).toEqual([250])
  })

  it('keeps the messages that wait for review', async () => {
    store(upi('250', 'shop@upi'), NOW - MINUTE)
    await scanned()
    failNextRead()

    expect(await amounts()).toEqual([250])
  })

  it('is not what an empty inbox is', async () => {
    expect(await scanned()).toEqual({ spends: [], inbox: 'read' })
    expect(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(NOW)

    await PatternDiscoveryService.scan()
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT)).toBe(NOW)
  })

  // Home's "Last scan was …" counts its Not nows from the last scan that read the inbox (useScanDue).
  it('clears the Not nows of the scan-due banner on a good read only, and not on a scan for formats', async () => {
    const putOff = () => {
      storage.set(MMKV_KEYS.SMS.SCAN_DUE_DISMISSED_AT, NOW - DAY)
      storage.set(MMKV_KEYS.SMS.SCAN_DUE_DISMISS_COUNT, 2)
    }
    const isPutOff = () => storage.contains(MMKV_KEYS.SMS.SCAN_DUE_DISMISS_COUNT)
    putOff()

    failNextRead()
    expect(await scanned()).toEqual({ spends: [], inbox: 'failed' })
    expect(isPutOff()).toBe(true)

    await PatternDiscoveryService.scan()
    expect(isPutOff()).toBe(true)

    expect(await scanned()).toEqual({ spends: [], inbox: 'read' })
    expect(isPutOff()).toBe(false)
    expect(storage.contains(MMKV_KEYS.SMS.SCAN_DUE_DISMISSED_AT)).toBe(false)
  })

  // Asking would open a dialog over whatever is on the screen.
  it('asks for nothing when SMS access was taken away after it was checked', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
    jest
      .mocked(checkSMSPermission)
      .mockResolvedValueOnce({ granted: true, canAskAgain: true, message: '' })
      .mockResolvedValue({ granted: false, canAskAgain: true, message: '' })

    expect(await scanned()).toEqual({ spends: [], inbox: 'off' })
    expect(storage.contains(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(false)
    expect(alert).not.toHaveBeenCalled()
    jest.mocked(checkSMSPermission).mockResolvedValue({ granted: true, canAskAgain: true, message: '' })
  })
})
