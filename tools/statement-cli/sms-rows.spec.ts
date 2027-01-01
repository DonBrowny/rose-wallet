import type { BackedUpSms } from './sms-backup'
import { selectSms, smsIngestRow } from './sms-rows'

// Synthetic messages in the shapes banks send; names, refs and accounts are made up
const DAY = Date.UTC(2026, 2, 2, 6, 30)

function sms(body: string, overrides: Partial<BackedUpSms> = {}): BackedUpSms {
  return { address: 'JD-SBIUPI-S', body, date: DAY, box: 1, ...overrides }
}

const UPI_DEBIT =
  'Dear UPI user A/C X4321 debited by 120.0 on date 02Mar26 trf to SUNRISE DAIRY Refno 412345678901. If not u? call 1800000000. -SBI'

describe('selectSms', () => {
  it('keeps inbox messages from business senders, in received order, and counts the rest', () => {
    const { messages, counts } = selectSms([
      sms('second', { date: DAY + 1000 }),
      sms('first'),
      sms('first'), // the same message twice in the backup
      sms('sent', { box: 2 }),
      sms('promotion', { address: 'JD-SBIUPI-P' }),
      sms('a person', { address: '+910000000000' }),
      sms('older sender form', { address: 'JD-SBIUPI', date: DAY + 2000 }),
    ])

    expect(messages.map((message) => [message.id, message.body, message.date])).toEqual([
      ['1', 'first', DAY],
      ['2', 'second', DAY + 1000],
      ['3', 'older sender form', DAY + 2000],
    ])
    expect(counts).toEqual({
      read: 7,
      notInbox: 1,
      outOfRange: 0,
      otherSender: 2,
      repeated: 1,
      senderWithoutSuffix: 1,
      kept: 3,
    })
  })

  it('keeps senders by the rule of the app: any code of 3 to 9 characters, and counts those without a suffix', () => {
    const { messages, counts } = selectSms([
      sms('short code', { address: 'VM-HDFC-S' }),
      sms('long code, no suffix', { address: 'JD-ICICIBANK', date: DAY + 1 }),
      sms('digits, no suffix', { address: 'AD-600000', date: DAY + 2 }),
      sms('short code of digits', { address: '56767', date: DAY + 3 }),
    ])

    expect(messages.map((message) => message.body)).toEqual(['short code', 'long code, no suffix'])
    expect(counts).toMatchObject({ otherSender: 2, senderWithoutSuffix: 1, kept: 2 })
  })

  it('keeps messages from `from` up to, not including, `to`', () => {
    const { messages, counts } = selectSms(
      [sms('before', { date: DAY - 1 }), sms('in'), sms('at the end', { date: DAY + 5000 })],
      { from: new Date(DAY), to: new Date(DAY + 5000) }
    )
    expect(messages.map((message) => message.body)).toEqual(['in'])
    expect(counts.outOfRange).toBe(2)
  })
})

describe('smsIngestRow', () => {
  it('takes amount, type and merchant from the pattern, and reads reference, account and bank', () => {
    const [message] = selectSms([sms(UPI_DEBIT)]).messages
    expect(
      smsIngestRow(message, { patternId: 7, type: 'debit', amount: 120, merchantRaw: ' SUNRISE DAIRY ' })
    ).toMatchObject({
      patternId: 7,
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

  it('leaves out what the message does not give', () => {
    const [message] = selectSms([sms('Rs.50 paid at a shop', { address: 'AD-EXMPBK-S' })]).messages
    expect(smsIngestRow(message, { patternId: 1, type: 'debit', amount: 50 })).toMatchObject({
      ref: null,
      account: null,
      merchantName: null,
      bank: null,
    })
  })
})
