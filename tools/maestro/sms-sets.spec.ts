import { draftPatterns } from '@/services/sms-parsing/draft-patterns'
import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import { isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { isTransactionalSender } from '@/utils/sms/is-transactional-sender'
import * as fs from 'fs'
import * as path from 'path'
import type { TestSms } from '../device-data/device'

// What the flows that get these messages as real SMS rely on: the app's own reading of each set.
const SETS_DIR = path.join(__dirname, '../../.maestro/sms')
const SETS = fs.readdirSync(SETS_DIR).filter((name) => name.endsWith('.json'))
const readSet = (name: string): TestSms[] => JSON.parse(fs.readFileSync(path.join(SETS_DIR, name), 'utf8'))

/** The formats a first scan finds in an inbox with only these messages. */
function formatsIn(messages: readonly TestSms[]) {
  const candidates = messages
    .filter(({ sender }) => isTransactionalSender(sender))
    .flatMap(({ sender, body }, index) => {
      const type = isTransactionCandidate(body)
      const sms = { id: String(index + 1), body, address: sender, date: index + 1, read: true, type: 1 }
      return type ? [{ sms, normalized: normalizeSMSTemplate(body), type }] : []
    })
  return draftPatterns(candidates)
}

describe('the message sets', () => {
  it.each(SETS)('%s has a sender and a body for each message', (name) => {
    for (const { sender, body } of readSet(name)) {
      expect(sender).toMatch(/^\S+$/)
      expect(body.length).toBeGreaterThan(0)
    }
  })
})

describe('two-formats', () => {
  it('comes from a sender the app reads', () => {
    for (const { sender } of readSet('two-formats.json')) expect(isTransactionalSender(sender)).toBe(true)
  })

  // Approve needs no taps in the message.
  it('is two message formats, whose amounts and merchants the app reads', () => {
    const formats = formatsIn(readSet('two-formats.json'))

    expect(formats.map(({ transactions }) => transactions.map((sms) => [sms.amount, sms.merchantRaw]))).toEqual([
      [
        [250, 'demoshop@upi'],
        [99, 'demochai@upi'],
      ],
      [
        [480, 'DEMO CAFE'],
        [1299, 'DEMO BOOKS'],
      ],
    ])
    for (const { transactions } of formats) {
      const built = buildTemplateFromLabels(
        transactions.map(({ body, amount, merchantRaw }) => ({ body, amount, merchant: merchantRaw }))
      )
      expect(built?.accuracy).toBe(1)
    }
  })

  // The emulator's inbox holds other messages. The flow finds its cards by "Rose Test", so none of them may join in.
  it('stays apart from the banks’ messages, and takes in its own from an earlier run', () => {
    const own = readSet('two-formats.json')

    const formats = formatsIn([...readSet('bank-messages.json'), ...own, ...own])

    const ours = formats.filter(({ transactions }) => transactions.some(({ body }) => body.includes('Rose Test')))
    expect(ours).toHaveLength(2)
    for (const { transactions } of ours) {
      expect(transactions).toHaveLength(4)
      expect(transactions.every(({ body }) => body.includes('Rose Test'))).toBe(true)
    }
  })
})

describe('bank-messages', () => {
  // The layouts of HDFC, SBI and ICICI, as getting-started-banks-seeded.yaml finds them on the device.
  it('is a format for each payment, with its amount and merchant, and none for the rest', () => {
    const formats = formatsIn(readSet('bank-messages.json'))

    expect(
      formats.map(({ occurrences, transactions: [sms] }) => [occurrences, sms.type, sms.amount, sms.merchantRaw])
    ).toEqual([
      [1, 'debit', 640, 'GREEN LEAF CAFE'], // HDFC debit card
      [1, 'debit', 475, 'SUNNY CRAFTS'], // SBI UPI
      [1, 'credit', 99, 'DEMO SENDER'], // SBI, money in
      [1, 'debit', 1349, 'BOOK NOOK'], // ICICI credit card
      [1, 'debit', 215, 'HAPPY TAILS'], // HDFC UPI
    ])
  })
})
