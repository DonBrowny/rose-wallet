import { smsMessages, TRANSACTION_TYPE } from '@/db/schema'
import { draftPatterns } from '@/services/sms-parsing/draft-patterns'
import { SMSDataExtractor } from '@/services/sms-parsing/sms-data-extractor-service'
import { spendsIn } from '@/services/sms-parsing/review-queue'
import { saveSmsAnswered } from '@/test-utils/save-answered'
import { openLocalSqliteDb, removeDbFile, tempDbPath } from '@/test-utils/local-sqlite-db'
import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import { isCompletedSpend, isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { triageSms } from '@/utils/pattern/triage-sms'
import { isTransactionalSender } from '@/utils/sms/is-transactional-sender'
import * as fs from 'fs'
import * as path from 'path'
import type { TestSms } from '../device-data/device'

// The review's module reads the phone's messages through it; these specs call only its pure spendsIn().
jest.mock('@/services/sms-parsing/sms-sync-service', () => ({ SmsSyncService: {} }))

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

// #280: senders with a shorter or longer code, or without a suffix, are read; a number, a contact or a promotion is not
describe('new-senders', () => {
  const set = readSet('new-senders.json')
  const passed = set.filter(({ sender }) => isTransactionalSender(sender))

  it('lets in the three new shapes only', () => {
    expect([...new Set(passed.map(({ sender }) => sender))]).toEqual(['VM-HDFC-S', 'JD-ICICIBNK', 'AD-HDFCBK'])
    expect(set.filter(({ sender }) => !isTransactionalSender(sender)).map(({ sender }) => sender)).toEqual([
      '+910000000000',
      '56767',
      'RaviKumar',
      'AD-HDFCBK-P',
      'HDFCBK',
      'AD-600000',
    ])
  })

  it('has a spend from each sender, and an OTP, an offer and a balance from the new ones that are no spend', () => {
    expect(set.map(({ body }) => isTransactionCandidate(body))).toEqual([
      ...Array(6).fill('debit'),
      null,
      null,
      null,
      'debit',
      'debit',
      'debit',
    ])
  })
})

describe('payee-names (#273)', () => {
  it('comes from a sender the app reads', () => {
    for (const { sender } of readSet('payee-names.json')) expect(isTransactionalSender(sender)).toBe(true)
  })

  // A payee with banking letters inside its name (RAVI SINGH holds SI) stays in the format of the others, and an
  // ATM stays apart from a shop.
  it('is one format for the three payees, and two for the card', () => {
    const formats = formatsIn(readSet('payee-names.json'))

    expect(
      formats.map(({ transactions }) => transactions.map((sms) => sms.body.match(/(?:to|at) ([A-Z ]+) on/)?.[1]))
    ).toEqual([['ASHA MEHTA', 'HILLSIDE DINER', 'RAVI SINGH'], ['HDFC ATM'], ['DEMO STORES']])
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

describe('same-merchant', () => {
  it('has the shops and amounts that sms-same-merchant.yaml looks for', () => {
    const formats = formatsIn(readSet('same-merchant.json'))

    expect(formats.flatMap(({ transactions }) => transactions.map((sms) => [sms.amount, sms.merchantRaw]))).toEqual([
      [312, 'DEMO CABS'],
      [191, 'BIGBASKET DAILY'],
      [184, 'BIGBASKET DAILY'],
      [271, 'SWIGGY DEMO TOWN'],
      [263, 'SWIGGY DEMO TOWN'],
    ])
  })
})

describe('same-amount', () => {
  // theme-phone-*.yaml looks at Android's own dialog, which only this question shows.
  it('is two spends on one day that Rose asks about: the same transaction, or not?', async () => {
    const file = tempDbPath()
    const { client, db } = await openLocalSqliteDb(file)
    const day = new Date(2026, 11, 1, 9, 10)
    const [first, second] = formatsIn(readSet('same-amount.json'))
      .flatMap(({ transactions }) => transactions)
      .map(({ amount, merchantRaw, body }) => ({ amount, merchantName: merchantRaw, body }))
    const save = async (sms: typeof first, asked: jest.Mock) => {
      const [{ id }] = await db
        .insert(smsMessages)
        .values({ sender: 'enc', body: 'enc', dateTime: day })
        .returning({ id: smsMessages.id })
      const input = { ...sms, smsId: id, occurredAt: day, sender: 'AD-HDFCBK-S', type: TRANSACTION_TYPE.Debit }
      await saveSmsAnswered(
        db,
        { ...input, categoryName: 'Other', isCategoryPicked: false },
        { confirmSameTransaction: asked }
      )
    }

    const askedFirst = jest.fn(async () => true)
    await save(first, askedFirst)
    const askedSecond = jest.fn(async () => true)
    await save(second, askedSecond)

    expect([first, second]).toMatchObject([
      { amount: 331, merchantName: 'DEMO TEA' },
      { amount: 331, merchantName: 'DEMO JUICE' },
    ])
    expect(askedFirst).not.toHaveBeenCalled()
    expect(askedSecond).toHaveBeenCalledTimes(1)
    client.close()
    removeDbFile(file)
  })
})

describe('bank-messages', () => {
  // The layouts of HDFC, SBI and ICICI, as getting-started-banks-seeded.yaml finds them on the device.
  it('is a format for each payment, with its amount and merchant, and none for the rest', () => {
    const formats = formatsIn(readSet('bank-messages.json'))

    expect(
      formats.map(({ occurrences, patternType, transactions: [sms] }) => [
        occurrences,
        patternType,
        sms.amount,
        sms.merchantRaw,
      ])
    ).toEqual([
      [1, 'debit', 640, 'GREEN LEAF CAFE'], // HDFC debit card
      [1, 'debit', 475, 'SUNNY CRAFTS'], // SBI UPI
      [1, 'debit', 1349, 'BOOK NOOK'], // ICICI credit card
      [1, 'debit', 215, 'HAPPY TAILS'], // HDFC UPI
      [1, 'credit', 99, 'DEMO SENDER'], // SBI, money in: a format that is kept, and not offered (#270)
    ])
  })
})

// sms-shop-wordings: each card names its shop, found where at, to and from name none (#272).
describe('shop-wordings', () => {
  it('is four spends from senders the app reads, each with its shop and amount, in the order sent', () => {
    const read = readSet('shop-wordings.json').map(({ sender, body }) => {
      expect(isTransactionalSender(sender)).toBe(true)
      expect(isCompletedSpend(body)).toBe(true)
      const fields = SMSDataExtractor.extract(body, 'expense')
      return [fields.amount?.value, fields.merchant, fields.raw.merchantPlace]
    })

    expect(read).toEqual([
      [1234, 'DEMO BAKERY', 'after-date'],
      [214, 'DR. LOTUS CLINIC', 'credited'],
      [726, 'MOONLIGHT CAFE', 'slashes'],
      [3456, 'CEDAR STORES', 'info'],
    ])
  })

  it('is four message formats of their own, so no card waits behind another', () => {
    expect(formatsIn(readSet('shop-wordings.json'))).toHaveLength(4)
  })
})

/** The spends the review shows for these messages before any format exists, as [amount, merchant], newest first. */
function reviewOf(messages: readonly TestSms[]) {
  const sms = messages.map(({ sender, body }, index) => ({
    id: String(index + 1),
    body: body.replaceAll('<ACCOUNT>', '4321').replaceAll('<RUN>', 'QZX'),
    address: sender,
    date: index + 1,
    read: true,
    type: 1,
  }))
  return spendsIn(triageSms(sms, { activeCandidates: [], rejectedCandidates: [] })).map(({ amount, merchantRaw }) => [
    amount,
    merchantRaw,
  ])
}

describe('money-in-debited', () => {
  // What sms-money-in-debited.yaml looks for (#271): the four spends, and none of the money that came in or reached a payee.
  it('is four spends in the review, and no money in', () => {
    const messages = readSet('money-in-debited.json')
    for (const { sender } of messages) expect(isTransactionalSender(sender)).toBe(true)
    expect(reviewOf(messages).map(([amount]) => amount)).toEqual([2719, 2718, 2717, 2716])
  })
})

describe('dr-credited', () => {
  // What sms-dr-credited.yaml looks for: spends in #269's wordings that also say "credited" stay spends, and money sent
  // or paid to the user is no spend (follow-up to #269 and #271).
  it('is four spends in the review, and neither refund', () => {
    const messages = readSet('dr-credited.json')
    for (const { sender } of messages) expect(isTransactionalSender(sender)).toBe(true)
    expect(messages.map(({ body }) => isTransactionCandidate(body.replaceAll('<ACCOUNT>', '4321')))).toEqual([
      'debit',
      'debit',
      'credit',
      'debit',
      'credit',
      'debit',
    ])
    expect(reviewOf(messages).map(([amount]) => amount)).toEqual([2734, 2733, 2732, 2731])
  })
})

describe('known-payment', () => {
  // The ₹212 that came back is money in (#271): sms-known-payment.yaml checks that it is not in the review.
  it('has the ₹345 and ₹346 in the review, and not the ₹212 that came back', () => {
    expect(reviewOf(readSet('known-payment.json')).map(([amount]) => amount)).toEqual([346, 345])
  })
})
