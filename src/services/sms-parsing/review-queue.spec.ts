import { findSureSpends } from '@/services/transaction-ingest/find-sure-spends'
import { fetchReviewQueue } from './review-queue'
import { SmsSyncService } from './sms-sync-service'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/sms-messages-repository')
jest.mock('@/services/transaction-ingest/find-sure-spends')
jest.mock('./sms-sync-service', () => ({ SmsSyncService: { syncWithQueue: jest.fn(), triageQueue: jest.fn() } }))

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

const TRIAGED = {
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

beforeEach(() => {
  jest.mocked(SmsSyncService.triageQueue).mockResolvedValue(TRIAGED as never)
  jest.mocked(findSureSpends).mockResolvedValue([
    { sure: null, guessId: 4 },
    { sure: { merchantId: 1, namesakeIds: [1], categoryId: 2 }, guessId: 2 },
  ])
})

it('has the spends with an amount, newest first, with what Rose is sure of, and no money in', async () => {
  expect(await fetchReviewQueue()).toEqual([
    expect.objectContaining({ smsId: 3, amount: 250, type: 'debit', sure: null, guessId: 4 }),
    expect.objectContaining({
      smsId: 1,
      amount: 10,
      patternId: 7,
      merchantRaw: 'Shop',
      sure: { merchantId: 1, namesakeIds: [1], categoryId: 2 },
    }),
  ])
  expect(SmsSyncService.syncWithQueue).not.toHaveBeenCalled()
})

it('still has them when what Rose is sure of cannot be read', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.mocked(findSureSpends).mockRejectedValueOnce(new Error('disk I/O error'))
  expect(await fetchReviewQueue()).toMatchObject([
    { smsId: 3, sure: null, guessId: null },
    { smsId: 1, sure: null },
  ])
})
