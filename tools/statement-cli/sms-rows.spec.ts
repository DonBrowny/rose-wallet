import type { BackedUpSms } from './sms-backup'
import { bankFromSender, smsToIngestRow, smsToIngestRows } from './sms-rows'

// Synthetic messages in the shapes banks send; names, refs and accounts are made up
const DAY = Date.UTC(2026, 2, 2, 6, 30)

function sms(body: string, overrides: Partial<BackedUpSms> = {}): BackedUpSms {
  return { address: 'JD-SBIUPI-S', body, date: DAY, box: 1, ...overrides }
}

const UPI_DEBIT =
  'Dear UPI user A/C X4321 debited by 120.0 on date 02Mar26 trf to SUNRISE DAIRY Refno 412345678901. If not u? call 1800000000. -SBI'
const CREDIT =
  'Dear SBI User, your A/c X4321-credited by Rs.99 on 02Mar26 transfer from EXAMPLE PERSON Ref No 412345678902 -SBI'
const OTP = 'Your OTP for login is 123456. Do not share it with anyone.'

describe('smsToIngestRow', () => {
  it('reads amount, type, reference, account, merchant and bank', () => {
    expect(smsToIngestRow(sms(UPI_DEBIT))).toMatchObject({
      amount: 120,
      type: 'debit',
      occurredAt: new Date(DAY),
      narration: UPI_DEBIT,
      ref: '412345678901',
      account: '4321',
      merchantName: 'SUNRISE DAIRY',
      bank: 'SBI',
    })
  })

  it('reads a credit', () => {
    expect(smsToIngestRow(sms(CREDIT))).toMatchObject({ amount: 99, type: 'credit', ref: '412345678902' })
  })

  it('keeps a message from an unknown sender that names an account', () => {
    expect(smsToIngestRow(sms(UPI_DEBIT, { address: 'AD-EXMPBK-S' }))).toMatchObject({ account: '4321', bank: 'SBI' })
  })

  it('drops a shop or app message: not from a bank sender and naming no account', () => {
    const shop = sms('Thank you for shopping! Rs.120 paid at SUNRISE DAIRY for order 1001.', { address: 'AD-SUNDRY-S' })
    expect(smsToIngestRow(shop)).toBe('not-from-bank')
  })

  it('keeps a bank message that names no account', () => {
    const atm = sms('Rs.2000.00 withdrawn at ATM EXAMPLE ROAD on 02-03-26.', { address: 'AD-SBIINB-S' })
    expect(smsToIngestRow(atm)).toMatchObject({ amount: 2000, account: null, bank: 'SBI' })
  })

  it('says why a message is not a row', () => {
    expect(smsToIngestRow(sms(OTP))).toBe('not-transaction')
    expect(smsToIngestRow(sms('Your A/c X4321 is debited by Rs. for charges'))).toBe('not-transaction')
  })
})

describe('smsToIngestRows', () => {
  it('keeps transactional inbox messages and counts what it drops', () => {
    const { rows, counts } = smsToIngestRows([
      sms(CREDIT, { date: DAY + 1000 }),
      sms(UPI_DEBIT),
      sms(UPI_DEBIT), // the same message twice in the backup
      sms(UPI_DEBIT, { box: 2 }),
      sms(UPI_DEBIT, { address: 'JD-SBIUPI-P' }),
      sms(UPI_DEBIT, { address: '+910000000000' }),
      sms(UPI_DEBIT, { address: 'JD-SBIUPI', date: DAY + 2000 }),
      sms(OTP),
    ])

    expect(rows.map((row) => [row.type, row.occurredAt.getTime()])).toEqual([
      ['debit', DAY],
      ['credit', DAY + 1000],
      ['debit', DAY + 2000],
    ])
    expect(counts).toEqual({
      read: 8,
      notInbox: 1,
      outOfRange: 0,
      otherSender: 2,
      repeated: 1,
      senderWithoutSuffix: 1,
      notTransaction: 1,
      notFromBank: 0,
      noAmount: 0,
      debit: 2,
      credit: 1,
      withReference: 3,
      withAccount: 3,
      withBank: 3,
    })
  })

  it('keeps messages from `from` up to, not including, `to`', () => {
    const { rows, counts } = smsToIngestRows(
      [sms(UPI_DEBIT, { date: DAY - 1 }), sms(UPI_DEBIT), sms(CREDIT, { date: DAY + 5000 })],
      { from: new Date(DAY), to: new Date(DAY + 5000) }
    )
    expect(rows).toHaveLength(1)
    expect(counts.outOfRange).toBe(2)
  })
})

describe('bankFromSender', () => {
  it('reads the bank from the sender header', () => {
    expect(bankFromSender('VM-HDFCBK-S')).toBe('HDFC')
    expect(bankFromSender('JD-SBIUPI-S')).toBe('SBI')
    expect(bankFromSender('AD-ICICIT')).toBe('ICICI')
    expect(bankFromSender('AD-EXMPBK-S')).toBeUndefined()
    expect(bankFromSender('+910000000000')).toBeUndefined()
  })
})
