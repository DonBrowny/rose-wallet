import { SMSPermissionService } from '@/services/sms-parsing/sms-permission-service'
import { SmsReadError } from '@/services/sms-parsing/sms-read-error'
import { SmsSyncService } from '@/services/sms-parsing/sms-sync-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { fetchSMSTransactions } from './use-sms-transactions'

jest.mock('@/services/sms-parsing/sms-sync-service', () => ({
  SmsSyncService: { syncWithQueue: jest.fn(), triageQueue: jest.fn() },
}))
jest.mock('@/services/sms-parsing/sms-permission-service', () => ({
  SMSPermissionService: { checkPermission: jest.fn() },
}))

const NOW = new Date(2026, 7, 18, 9, 30).getTime()

const DAY = 24 * 60 * 60 * 1000

const sms = (id: number, body: string) => ({
  id: String(id),
  body,
  address: 'AD-HDFCBK-S',
  date: id * 1000,
  read: true,
})
const extracted = (id: number, type: 'debit' | 'credit') => ({
  sms: sms(id, 'Rs.10'),
  patternId: 7,
  amount: 10,
  type,
  merchantRaw: ' Shop ',
})
const candidate = (id: number, body: string, type: 'debit' | 'credit') => ({ sms: sms(id, body), normalized: '', type })

const RESULT = {
  extracted: [extracted(1, 'debit'), extracted(4, 'credit')],
  candidates: [
    candidate(3, 'Rs.250.00 debited from a/c XX1234 to SWIGGY', 'debit'),
    candidate(5, 'Rs.900.00 credited to a/c XX1234', 'credit'),
    candidate(2, 'Debited from a/c XX1234', 'debit'),
  ],
  heldBack: [],
  ignored: 0,
  totalRead: 5,
}

function setAccess(granted: boolean) {
  jest.mocked(SMSPermissionService.checkPermission).mockResolvedValue({ granted, canAskAgain: true, message: '' })
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW })
  jest.clearAllMocks()
  storage.clearAll()
  setAccess(true)
  jest.mocked(SmsSyncService.syncWithQueue).mockResolvedValue(RESULT as never)
  jest.mocked(SmsSyncService.triageQueue).mockResolvedValue(RESULT as never)
})

afterEach(() => jest.useRealTimers())

describe('fetchSMSTransactions', () => {
  it('returns the spends with an amount, newest first, and no money in', async () => {
    expect(await fetchSMSTransactions()).toEqual({
      spends: [
        expect.objectContaining({ smsId: 3, amount: 250, type: 'debit' }),
        expect.objectContaining({ smsId: 1, amount: 10, patternId: 7, merchantRaw: 'Shop' }),
      ],
      inbox: 'read',
    })
  })

  it('reads the last month first, and then from three days before the last read', async () => {
    await fetchSMSTransactions()
    jest.setSystemTime(NOW + 5000)
    await fetchSMSTransactions()

    expect(jest.mocked(SmsSyncService.syncWithQueue).mock.calls).toEqual([
      [{ startTimestamp: new Date(2026, 6, 18, 9, 30).getTime(), endTimestamp: NOW }],
      [{ startTimestamp: NOW - 3 * DAY, endTimestamp: NOW + 5000 }],
    ])
  })

  it('reads the last month again when the last read lies ahead: the clock was set back', async () => {
    storage.set(MMKV_KEYS.SMS.LAST_READ_AT, NOW + 1)
    await fetchSMSTransactions()

    expect(SmsSyncService.syncWithQueue).toHaveBeenCalledWith({
      startTimestamp: new Date(2026, 6, 18, 9, 30).getTime(),
      endTimestamp: NOW,
    })
    expect(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(NOW)
  })

  it('fails when the messages cannot be stored, and reads them again', async () => {
    jest.mocked(SmsSyncService.syncWithQueue).mockRejectedValueOnce(new Error('disk'))
    await expect(fetchSMSTransactions()).rejects.toThrow('disk')
    expect(storage.contains(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(false)
  })

  it('shows what is stored after a failed read of the inbox, says so, and reads the same messages again', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    storage.set(MMKV_KEYS.SMS.LAST_READ_AT, NOW - DAY)
    jest.mocked(SmsSyncService.syncWithQueue).mockRejectedValueOnce(new SmsReadError('no cursor'))

    expect(await fetchSMSTransactions()).toEqual({ spends: [expect.anything(), expect.anything()], inbox: 'failed' })
    expect(storage.getNumber(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(NOW - DAY)

    expect(await fetchSMSTransactions()).toMatchObject({ inbox: 'read' })
    expect(jest.mocked(SmsSyncService.syncWithQueue).mock.calls.map(([range]) => range)).toEqual([
      { startTimestamp: NOW - 4 * DAY, endTimestamp: NOW },
      { startTimestamp: NOW - 4 * DAY, endTimestamp: NOW },
    ])
  })

  it('takes a read that failed because SMS access was taken away for access that is off', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.mocked(SmsSyncService.syncWithQueue).mockImplementationOnce(async () => {
      setAccess(false)
      throw new SmsReadError('SMS permission not granted')
    })

    expect(await fetchSMSTransactions()).toMatchObject({ inbox: 'off' })
    expect(storage.contains(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(false)
  })

  it('shows what is stored without SMS access, and does not move the place it reads from', async () => {
    setAccess(false)
    expect(await fetchSMSTransactions()).toEqual({ spends: [expect.anything(), expect.anything()], inbox: 'off' })
    expect(SmsSyncService.syncWithQueue).not.toHaveBeenCalled()
    expect(storage.contains(MMKV_KEYS.SMS.LAST_READ_AT)).toBe(false)
  })
})
