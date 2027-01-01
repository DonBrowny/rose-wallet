import type { Pattern } from '@/db/schema'
import { getPatterns } from '@/services/database/patterns-repository'
import {
  areSmsStored,
  freeHeldBackSms,
  getHeldBackSms,
  getUnmatchedSms,
  storeSms,
  updateSmsMatchStatusByIds,
} from '@/services/database/sms-messages-repository'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import type { SMSMessage } from 'rose-sms-reader'
import { SMSService } from './sms-service'
import { SmsSyncService } from './sms-sync-service'

jest.mock('@/services/database/patterns-repository', () => ({
  getPatterns: jest.fn(),
}))

jest.mock('@/services/database/sms-messages-repository', () => ({
  areSmsStored: jest.fn(),
  storeSms: jest.fn(),
  getUnmatchedSms: jest.fn(),
  getHeldBackSms: jest.fn(async () => []),
  freeHeldBackSms: jest.fn(),
  updateSmsMatchStatusByIds: jest.fn(),
}))

jest.mock('./sms-service', () => ({
  SMSService: { getTransactionalSMS: jest.fn() },
}))

const mockGetPatterns = getPatterns as jest.Mock
const mockGetTransactionalSMS = SMSService.getTransactionalSMS as jest.Mock
const mockAreStored = areSmsStored as jest.Mock
const mockStore = storeSms as jest.Mock
const mockGetUnmatched = getUnmatchedSms as jest.Mock
const mockUpdateStatus = updateSmsMatchStatusByIds as jest.Mock

const DEBIT_SMS =
  'Rs.250 debited from a/c **1234 on 15-08-25 to VPA swiggy@icici UPI Ref 987654321098. Avl Bal Rs.3,750.25'
const DEBIT_VARIANT =
  'Rs.1,500.00 debited from a/c **1234 on 16-08-25 to VPA zomato@hdfc UPI Ref 123456789012. Avl Bal Rs.2,250.25'
const DEBIT_TEMPLATE =
  'Rs.<AMT> debited from a/c **1234 on 15-08-25 to VPA <MERCHANT> UPI Ref 987654321098. Avl Bal Rs.3,750.25'
const PROMO_SMS = 'Flat 50% off! Order now for just Rs.99. T&C apply.'
const OTP_SMS = '123456 is your OTP for login. Do not share it with anyone.'
const ATM_SMS = 'ATM withdrawal of Rs.2,000 from card **9876 on 18-08-25 at HDFC ATM MG ROAD'

let nextId = 1
function makeSms(body: string): SMSMessage {
  return { id: String(nextId++), body, address: 'AD-HDFCBK-T', date: nextId, read: true, type: 1 }
}

function makePattern(overrides: Partial<Pattern>): Pattern {
  return {
    id: 1,
    name: 'test-pattern',
    groupingPattern: '',
    extractionPattern: '',
    extractionRegex: null,
    sender: null,
    normalizerVersion: 1,
    type: 'debit',
    status: 'approved',
    isActive: true,
    usageCount: 0,
    lastUsedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

function mockRead(bodies: string[]) {
  mockGetTransactionalSMS.mockResolvedValue({
    success: true,
    sms: bodies.map(makeSms),
    totalSMSRead: bodies.length,
    filteredSMSCount: bodies.length,
    errors: [],
  })
}

describe('SmsSyncService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockGetPatterns.mockResolvedValue({ active: [], rejected: [] })
    mockGetUnmatched.mockResolvedValue([])
    mockAreStored.mockImplementation(async (inputs: unknown[]) => inputs.map(() => false))
  })

  it('extracts from SMS matching an approved pattern', async () => {
    const pattern = makePattern({
      id: 7,
      name: 'hdfc-upi-debit',
      groupingPattern: normalizeSMSTemplate(DEBIT_SMS),
      extractionPattern: DEBIT_TEMPLATE,
    })
    mockGetPatterns.mockResolvedValue({ active: [pattern], rejected: [] })
    mockRead([DEBIT_SMS, DEBIT_VARIANT])

    const result = await SmsSyncService.sync({ startTimestamp: 0, endTimestamp: 100 })

    expect(result.extracted).toHaveLength(2)
    expect(result.extracted[0]).toMatchObject({ patternId: 7, amount: 250, merchantRaw: 'swiggy@icici' })
    expect(result.extracted[1]).toMatchObject({ patternId: 7, amount: 1500, merchantRaw: 'zomato@hdfc' })
    expect(result.candidates).toHaveLength(0)
  })

  it('extracts from the template even when a stale compiled regex is stored', async () => {
    const pattern = makePattern({
      groupingPattern: normalizeSMSTemplate(DEBIT_SMS),
      extractionPattern: DEBIT_TEMPLATE,
      extractionRegex: '^a stale compiled regex that matches nothing$',
    })
    mockGetPatterns.mockResolvedValue({ active: [pattern], rejected: [] })
    mockRead([DEBIT_SMS])

    const result = await SmsSyncService.sync({ startTimestamp: 0, endTimestamp: 100 })
    expect(result.extracted[0]).toMatchObject({ amount: 250, merchantRaw: 'swiggy@icici' })
  })

  it('ignores SMS matching a rejected pattern', async () => {
    const rejected = makePattern({ status: 'rejected', groupingPattern: normalizeSMSTemplate(DEBIT_SMS) })
    mockGetPatterns.mockResolvedValue({ active: [], rejected: [rejected] })
    mockRead([DEBIT_SMS])

    const result = await SmsSyncService.sync({ startTimestamp: 0, endTimestamp: 100 })
    expect(result.extracted).toHaveLength(0)
    expect(result.candidates).toHaveLength(0)
    expect(result.ignored).toBe(1)
  })

  it('routes unmatched transaction-like SMS to candidates and drops noise', async () => {
    mockRead([DEBIT_SMS, PROMO_SMS, OTP_SMS])

    const result = await SmsSyncService.sync({ startTimestamp: 0, endTimestamp: 100 })

    expect(result.candidates).toHaveLength(1)
    expect(result.candidates[0].type).toBe('debit')
    expect(result.candidates[0].normalized).toBe(normalizeSMSTemplate(DEBIT_SMS))
    expect(result.ignored).toBe(2)
    expect(result.totalRead).toBe(3)
  })

  // #280: a sender the filter passes only since then goes the same way as any other
  it.each(['VM-HDFC', 'JD-ICICIBANK-T', 'AD-HDFCBK'])(
    'reads a spend from %s, and sets its OTP, offer and balance aside',
    async (address) => {
      const BALANCE_SMS = 'Available balance in your a/c **1234 is Rs.3,750.25 as on 15-08-25.'
      mockGetTransactionalSMS.mockResolvedValue({
        success: true,
        sms: [DEBIT_SMS, OTP_SMS, PROMO_SMS, BALANCE_SMS].map((body) => ({ ...makeSms(body), address })),
        totalSMSRead: 4,
        filteredSMSCount: 4,
        errors: [],
      })

      const result = await SmsSyncService.sync({ startTimestamp: 0, endTimestamp: 100 })

      expect(result.candidates.map(({ sms }) => sms.body)).toEqual([DEBIT_SMS])
      expect(result.candidates[0].type).toBe('debit')
      expect(result.ignored).toBe(3)
    }
  )

  it('falls back to the candidate queue when a matched pattern fails to extract (drift)', async () => {
    const drifted = makePattern({
      groupingPattern: normalizeSMSTemplate(DEBIT_SMS),
      extractionPattern: 'A completely different structure <AMT> that will not match',
    })
    mockGetPatterns.mockResolvedValue({ active: [drifted], rejected: [] })
    mockRead([DEBIT_SMS])

    const result = await SmsSyncService.sync({ startTimestamp: 0, endTimestamp: 100 })
    expect(result.extracted).toHaveLength(0)
    expect(result.candidates).toHaveLength(1)
  })

  it('throws when SMS reading fails', async () => {
    mockGetTransactionalSMS.mockResolvedValue({
      success: false,
      sms: [],
      totalSMSRead: 0,
      filteredSMSCount: 0,
      errors: ['Permission denied'],
    })

    await expect(SmsSyncService.sync({ startTimestamp: 0, endTimestamp: 100 })).rejects.toThrow('Permission denied')
  })

  describe('syncWithQueue', () => {
    it('persists transaction-relevant fresh SMS and answers from the queue', async () => {
      mockRead([DEBIT_SMS, OTP_SMS])
      mockGetUnmatched.mockResolvedValue([
        { id: 11, sender: 'AD-HDFCBK-T', body: DEBIT_SMS, date: 5 },
        { id: 12, sender: 'BZ-SBIINB-T', body: DEBIT_VARIANT, date: 6 },
      ])

      const result = await SmsSyncService.syncWithQueue({ startTimestamp: 0, endTimestamp: 100 })

      // The fresh debit was enqueued; the OTP was not.
      expect(mockStore.mock.calls).toEqual([
        [[expect.objectContaining({ body: DEBIT_SMS })], 'unmatched'],
        [[], 'format-ignored'],
      ])

      // Results come from the queue rows (durable ids), not the fresh scan.
      expect(result.candidates.map((c) => c.sms.id)).toEqual(['11', '12'])
      expect(result.totalRead).toBe(2)
      expect(mockUpdateStatus).toHaveBeenCalledWith([], 'ignored')
    })

    it('stores only the messages that are not stored yet', async () => {
      mockRead([DEBIT_SMS, DEBIT_VARIANT])
      mockAreStored.mockResolvedValue([true, false])

      const result = await SmsSyncService.syncWithQueue({ startTimestamp: 0, endTimestamp: 100 })

      expect(mockStore.mock.calls[0]).toEqual([[expect.objectContaining({ body: DEBIT_VARIANT })], 'unmatched'])
      expect(result.totalRead).toBe(2)
    })

    it('resurfaces the backlog once a pattern is approved', async () => {
      const pattern = makePattern({
        id: 9,
        groupingPattern: normalizeSMSTemplate(DEBIT_SMS),
        extractionPattern: DEBIT_TEMPLATE,
      })
      mockGetPatterns.mockResolvedValue({ active: [pattern], rejected: [] })
      mockRead([])
      mockGetUnmatched.mockResolvedValue([
        { id: 21, sender: 'AD-HDFCBK-T', body: DEBIT_SMS, date: 5 },
        { id: 22, sender: 'AD-HDFCBK-T', body: DEBIT_VARIANT, date: 6 },
      ])

      const result = await SmsSyncService.syncWithQueue({ startTimestamp: 0, endTimestamp: 100 })

      expect(result.extracted.map((e) => ({ id: e.sms.id, amount: e.amount }))).toEqual([
        { id: '21', amount: 250 },
        { id: '22', amount: 1500 },
      ])
    })

    it('holds back queue rows whose pattern was rejected', async () => {
      const rejected = makePattern({ status: 'rejected', groupingPattern: normalizeSMSTemplate(DEBIT_SMS) })
      mockGetPatterns.mockResolvedValue({ active: [], rejected: [rejected] })
      mockRead([])
      mockGetUnmatched.mockResolvedValue([
        { id: 31, sender: 'AD-HDFCBK-T', body: DEBIT_SMS, date: 5 },
        { id: 32, sender: 'BZ-SBIINB-T', body: ATM_SMS, date: 6 },
      ])

      const result = await SmsSyncService.syncWithQueue({ startTimestamp: 0, endTimestamp: 100 })

      expect(mockUpdateStatus.mock.calls).toEqual([
        [[31], 'format-ignored'],
        [[], 'ignored'],
      ])
      expect(result.candidates.map((c) => c.sms.id)).toEqual(['32'])
    })
  })

  describe('messages held back before #279', () => {
    // Synthetic: the bank's transfer between the user's own accounts, alike to its UPI payment.
    const TRANSFER_SMS =
      'Rs.5,000.00 debited from a/c **1234 on 15-08-25 to a/c **5678 UPI Ref 987654321098. Avl Bal Rs.3,750.25'
    const TRANSFER_TEMPLATE =
      'Rs.<AMT> debited from a/c **1234 on 15-08-25 to a/c <MERCHANT> UPI Ref 987654321098. Avl Bal Rs.3,750.25'
    const ignored = makePattern({
      id: 2,
      status: 'rejected',
      groupingPattern: normalizeSMSTemplate(TRANSFER_SMS),
      extractionPattern: TRANSFER_TEMPLATE,
    })
    const approved = makePattern({
      groupingPattern: normalizeSMSTemplate(DEBIT_SMS),
      extractionPattern: DEBIT_TEMPLATE,
    })
    const held = [
      { id: 41, sender: 'AD-HDFCBK-T', body: DEBIT_VARIANT, date: 5 },
      { id: 42, sender: 'AD-HDFCBK-T', body: TRANSFER_SMS, date: 6 },
    ].map((row) => ({ ...row, matchStatus: 'format-ignored' as const, takenBack: false }))

    beforeEach(() => {
      mockRead([])
      mockGetUnmatched.mockResolvedValue([])
      jest.mocked(getHeldBackSms).mockResolvedValue(held)
    })

    it('frees one that an approved format reads, and keeps the one its ignored format still holds back', async () => {
      mockGetPatterns.mockResolvedValue({ active: [approved], rejected: [ignored] })

      await SmsSyncService.syncWithQueue({ startTimestamp: 0, endTimestamp: 100 })

      expect(jest.mocked(freeHeldBackSms).mock.calls).toEqual([[[41]]])
    })

    it('keeps both when no approved format reads them', async () => {
      mockGetPatterns.mockResolvedValue({ active: [{ ...approved, status: 'needs-review' }], rejected: [ignored] })

      await SmsSyncService.syncWithQueue({ startTimestamp: 0, endTimestamp: 100 })

      expect(jest.mocked(freeHeldBackSms).mock.calls).toEqual([[[]]])
    })

    it('frees the same when a scan cut short is run again', async () => {
      mockGetPatterns.mockResolvedValue({ active: [approved], rejected: [ignored] })
      jest.mocked(freeHeldBackSms).mockRejectedValueOnce(new Error('killed'))

      await expect(SmsSyncService.syncWithQueue({ startTimestamp: 0, endTimestamp: 100 })).rejects.toThrow('killed')
      await SmsSyncService.syncWithQueue({ startTimestamp: 0, endTimestamp: 100 })

      expect(jest.mocked(freeHeldBackSms).mock.calls).toEqual([[[41]], [[41]]])
    })
  })
})
