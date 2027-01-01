import { PATTERN_STATUS, TRANSACTION_TYPE, type PatternStatus, type TransactionType } from '@/db/schema'
import { draftPatterns } from '@/services/sms-parsing/draft-patterns'
import { murmurHash32 } from '@/utils/hash/murmur32'
import type { SMSMessage } from 'rose-sms-reader'
import { isTransactionCandidate } from './is-transaction-candidate'
import { normalizeSMSTemplate } from './normalize-sms-template'
import {
  findFormat,
  formatQueryOf,
  isFreedFromIgnored,
  toMatchCandidates,
  triageSms,
  type TriagePattern,
} from './triage-sms'

jest.mock('rose-sms-reader', () => ({}))

// Synthetic messages only: one bank's wording of money out and of money in, alike but for one word.
const debited = (amount: string, ref: string) =>
  `Your A/c XX1234 is debited with Rs.${amount} on 12-08-26 by UPI Ref ${ref}. Avl Bal Rs.10,000.00 -DEMO BANK`
const credited = (amount: string, ref: string) =>
  `Your A/c XX1234 is credited with Rs.${amount} on 12-08-26 by UPI Ref ${ref}. Avl Bal Rs.10,000.00 -DEMO BANK`

let nextId = 1
function sms(body: string): SMSMessage {
  const id = nextId++
  return { id: String(id), body, address: 'AD-DEMOBK-S', date: 1_700_000_000_000 + id, read: true, type: 1 }
}

/** The formats a scan would draft from these messages, with ids, as the app stores them. */
function drafted(messages: SMSMessage[]): TriagePattern[] {
  const candidates = messages.map((message) => ({
    sms: message,
    normalized: normalizeSMSTemplate(message.body),
    type: isTransactionCandidate(message.body) as TransactionType,
  }))
  return draftPatterns(candidates).map((draft, index) => ({
    id: index + 1,
    name: murmurHash32(draft.groupingTemplate),
    type: draft.patternType,
    groupingPattern: draft.groupingTemplate,
    extractionPattern: draft.template,
  }))
}

function format(type: TransactionType, body: string, id: number): TriagePattern {
  const groupingPattern = normalizeSMSTemplate(body)
  return { id, name: murmurHash32(groupingPattern), type, groupingPattern, extractionPattern: body }
}

describe('triageSms with formats of both directions', () => {
  it('reads a credit as a credit or not at all when every drafted format is in use', () => {
    const messages = [debited('250.00', '111'), debited('99.00', '222'), credited('5,000.00', '333')].map(sms)
    const result = triageSms(messages, {
      activeCandidates: toMatchCandidates(drafted(messages)),
      rejectedCandidates: [],
    })

    const credit = messages[2]
    const typeOf = (message: SMSMessage) =>
      [...result.extracted, ...result.candidates].find((read) => read.sms === message)?.type
    expect(typeOf(credit)).toBe(TRANSACTION_TYPE.Credit)
    expect(typeOf(messages[0])).toBe(TRANSACTION_TYPE.Debit)
    expect(result.extracted.map(({ sms: { id }, type }) => [id, type])).toEqual([
      [messages[0].id, TRANSACTION_TYPE.Debit],
      [messages[1].id, TRANSACTION_TYPE.Debit],
      [credit.id, TRANSACTION_TYPE.Credit],
    ])
  })

  it('reads a spend beside a money-in format like it, in use or ignored, as it did without them', () => {
    const spend = sms(debited('480.00', '444'))
    const inUse = format(TRANSACTION_TYPE.Credit, credited('<AMT>', '1'), 1)
    const ignored = format(TRANSACTION_TYPE.Credit, credited('<AMT>', '2'), 2)

    const alone = triageSms([spend], { activeCandidates: [], rejectedCandidates: [] })
    const beside = triageSms([spend], {
      activeCandidates: toMatchCandidates([inUse]),
      rejectedCandidates: toMatchCandidates([ignored]),
    })

    expect(beside).toEqual(alone)
    expect(beside.candidates.map(({ type }) => type)).toEqual([TRANSACTION_TYPE.Debit])
    expect(beside.heldBack).toEqual([])
  })

  it('reads money in beside a spend format like it as money in, and an ignored money-in format holds it back', () => {
    const credit = sms(credited('5,000.00', '555'))
    const spendFormat = format(TRANSACTION_TYPE.Debit, debited('<AMT>', '1'), 1)

    const read = triageSms([credit], { activeCandidates: toMatchCandidates([spendFormat]), rejectedCandidates: [] })
    expect(read.extracted).toEqual([])
    expect(read.candidates.map(({ type }) => type)).toEqual([TRANSACTION_TYPE.Credit])

    const ignored = format(TRANSACTION_TYPE.Credit, credited('<AMT>', '2'), 2)
    const held = triageSms([credit], { activeCandidates: [], rejectedCandidates: toMatchCandidates([ignored]) })
    expect(held.heldBack).toEqual([credit])
  })
})

describe('findFormat', () => {
  const spendFormat = format(TRANSACTION_TYPE.Debit, debited('<AMT>', '1'), 1)
  const creditFormat = format(TRANSACTION_TYPE.Credit, credited('<AMT>', '2'), 2)
  const context = { activeCandidates: toMatchCandidates([spendFormat, creditFormat]), rejectedCandidates: [] }

  it('compares a message of a known direction with the formats of that direction only', () => {
    expect(findFormat(formatQueryOf(credited('480.00', '777')), context)?.value).toBe(creditFormat)
    expect(
      findFormat(
        { ...formatQueryOf(debited('1.00', '8')), direction: TRANSACTION_TYPE.Credit },
        { ...context, activeCandidates: toMatchCandidates([spendFormat]) }
      )
    ).toBeNull()
  })

  it('compares a message without a direction of its own with every format, as before', () => {
    const query = { ...formatQueryOf(debited('480.00', '777')), direction: null }
    expect(
      findFormat(query, { activeCandidates: toMatchCandidates([creditFormat]), rejectedCandidates: [] })?.value
    ).toBe(creditFormat)
  })

  it('takes an ignored format with no place for the merchant that is alike, when no format in use reads it', () => {
    const ignored = format(TRANSACTION_TYPE.Debit, debited('<AMT>', '3'), 3)
    expect(
      findFormat(formatQueryOf(debited('480.00', '777')), {
        ...context,
        rejectedCandidates: toMatchCandidates([ignored]),
      })
    ).toMatchObject({ value: ignored, ignored: true, reading: null })
  })
})

// Synthetic: one bank's card spend in two wordings, 0.9 alike, and neither template reads the other (#276).
const cardSpend = (verb: 'on' | 'using', amount: string, merchant: string) =>
  `Rs ${amount} spent ${verb} DEMO Bank Card XX1234 at ${merchant} on 14-08-26. Avl Lmt Rs 49,520.00`

/** A format grouped by one message, with a template of another: the likeness and the reading can differ. */
function formatOf(id: number, groupedBy: string, template: string, status: PatternStatus): TriagePattern {
  const groupingPattern = normalizeSMSTemplate(groupedBy)
  return {
    id,
    name: murmurHash32(groupingPattern),
    type: TRANSACTION_TYPE.Debit,
    groupingPattern,
    extractionPattern: template,
    status,
  }
}

describe('the most alike format that reads a message (#276)', () => {
  const spentOn = formatOf(
    1,
    cardSpend('on', '250.00', 'BOOK NOOK'),
    cardSpend('on', '<AMT>', '<MERCHANT>'),
    PATTERN_STATUS.Approved
  )
  const spentUsing = formatOf(
    2,
    `${cardSpend('using', '99.00', 'LEAF')} -DEMO BANK`,
    cardSpend('using', '<AMT>', '<MERCHANT>'),
    PATTERN_STATUS.Approved
  )
  const both = { activeCandidates: toMatchCandidates([spentOn, spentUsing]), rejectedCandidates: [] }

  it('reads a message with the less alike format when the most alike one can’t read it', () => {
    const message = sms(cardSpend('using', '480.00', 'BOOK NOOK'))
    const query = formatQueryOf(message.body)
    const [first, second] = [spentOn, spentUsing].map(
      (each) => findFormat(query, { ...both, activeCandidates: toMatchCandidates([each]) })!.score
    )
    expect(first).toBeGreaterThan(second)

    const result = triageSms([message], both)

    expect(result.extracted).toEqual([
      {
        sms: message,
        patternId: 2,
        patternName: spentUsing.name,
        type: TRANSACTION_TYPE.Debit,
        amount: 480,
        merchantRaw: 'BOOK NOOK',
      },
    ])
    expect(result.candidates).toEqual([])
  })

  it('goes on past an identical format whose template can’t read the message', () => {
    const message = sms(cardSpend('using', '480.00', 'BOOK NOOK'))
    // Grouped by this very wording, but taught on the other one.
    const identical = formatOf(3, message.body, cardSpend('on', '<AMT>', '<MERCHANT>'), PATTERN_STATUS.Approved)
    const context = { activeCandidates: toMatchCandidates([identical, spentUsing]), rejectedCandidates: [] }

    expect(findFormat(formatQueryOf(message.body), context)).toMatchObject({
      value: spentUsing,
      reading: { amount: 480, merchantRaw: 'BOOK NOOK' },
    })
    expect(triageSms([message], context).extracted.map(({ patternId }) => patternId)).toEqual([2])
  })

  it('takes the more alike of two that read it, whatever its status, and the approved one of two equally alike', () => {
    const message = cardSpend('on', '480.00', 'BOOK NOOK')
    const draft = { ...spentOn, id: 4, status: PATTERN_STATUS.NeedsReview }
    const lessAlike = formatOf(
      5,
      `${cardSpend('on', '99.00', 'LEAF')} -DEMO BANK`,
      cardSpend('on', '<AMT>', '<MERCHANT>'),
      PATTERN_STATUS.Approved
    )
    const pick = (...formats: TriagePattern[]) =>
      findFormat(formatQueryOf(message), { activeCandidates: toMatchCandidates(formats), rejectedCandidates: [] })
        ?.value.id

    expect(pick(lessAlike, draft)).toBe(4)
    expect(pick(draft, spentOn)).toBe(1)
    expect(pick(spentOn, draft)).toBe(1)
  })

  it('gives a message that no alike format reads to the most alike one, with nothing read, and triage passes it on', () => {
    const message = sms(`${cardSpend('using', '480.00', 'BOOK NOOK')} has been reversed`)

    expect(findFormat(formatQueryOf(message.body), both)).toMatchObject({ value: spentUsing, reading: null })
    const result = triageSms([message], both)
    expect(result.extracted).toEqual([])
    expect(result.candidates.map(({ sms: { id } }) => id)).toEqual([message.id])
  })

  it('reads nothing with a less alike format whose open merchant takes in a date, an amount or a status', () => {
    const message = sms(
      'Rs 480.00 spent using DEMO Bank Card XX1234 at BOOK NOOK on 14-08-26. reversed Avl Lmt Rs 49,520.00'
    )
    // Its template ends with the merchant, so the merchant takes in the rest of any message.
    const open = formatOf(
      3,
      'Rs 99.00 spent using DEMO Bank Card XX1234 at LEAF',
      'Rs <AMT> spent using DEMO Bank Card XX1234 at <MERCHANT>',
      PATTERN_STATUS.Approved
    )
    const context = { activeCandidates: toMatchCandidates([spentOn, spentUsing, open]), rejectedCandidates: [] }
    const alone = { activeCandidates: toMatchCandidates([open]), rejectedCandidates: [] }

    expect(findFormat(formatQueryOf(message.body), context)).toMatchObject({ value: spentOn, reading: null })
    expect(triageSms([message], context).extracted).toEqual([])
    // As the most alike, it reads as it did before #276.
    expect(findFormat(formatQueryOf(message.body), alone)?.reading?.merchantRaw).toBe(
      'BOOK NOOK on 14-08-26. reversed Avl Lmt Rs 49,520.00'
    )
    // A clean merchant it still reads, though it is less alike.
    const clean = cardSpend('using', '480.00', 'BOOK NOOK').replace(' on 14-08-26. Avl Lmt Rs 49,520.00', '')
    expect(findFormat(formatQueryOf(clean), context)).toMatchObject({
      value: open,
      reading: { amount: 480, merchantRaw: 'BOOK NOOK' },
    })
  })

  it('reads no "credited" with alike "debited" formats only', () => {
    const credit = sms(credited('5,000.00', '555'))
    const spends = [1, 2].map((id) => format(TRANSACTION_TYPE.Debit, debited('<AMT>', String(id)), id))

    const result = triageSms([credit], { activeCandidates: toMatchCandidates(spends), rejectedCandidates: [] })

    expect(result.extracted).toEqual([])
    expect(result.candidates.map(({ type }) => type)).toEqual([TRANSACTION_TYPE.Credit])
  })

  it('prefers a format that takes no stray changing word into the merchant', () => {
    // Synthetic: a payee's credit with a time that the more alike format's message didn't have.
    const payment = (when: string, payee: string) =>
      `Rs.480.00 debited from A/c XX1234 on ${when} ${payee} credited. UPI Ref 123456789012 -DEMO BANK`
    const message = payment('12-Jun-26; 10:30;', 'ASHA')
    const withoutTime = formatOf(
      1,
      payment('09-May-26;', 'ASHA'),
      payment('09-May-26;', '<MERCHANT>').replace('480.00', '<AMT>'),
      PATTERN_STATUS.Approved
    )
    const withTime = formatOf(
      2,
      payment('09-May-26; 09:15;', 'THE GREEN LEAF GROCERS AND SONS'),
      payment('09-May-26; 09:15;', '<MERCHANT>').replace('480.00', '<AMT>'),
      PATTERN_STATUS.Approved
    )
    const alone = { activeCandidates: toMatchCandidates([withoutTime]), rejectedCandidates: [] }
    const together = { activeCandidates: toMatchCandidates([withoutTime, withTime]), rejectedCandidates: [] }

    // Alone, the format without the time is the only one that reads it, and takes the time in: #275 reads it so.
    expect(findFormat(formatQueryOf(message), alone)?.reading?.merchantRaw).toBe('10:30; ASHA')
    expect(findFormat(formatQueryOf(message), together)).toMatchObject({
      value: withTime,
      reading: { amount: 480, merchantRaw: 'ASHA' },
    })
  })
})

// Synthetic (#279): one bank's UPI payment and its transfer between the user's own accounts, 0.9 alike.
const upiPayment = (amount: string, date: string, vpa: string, ref: string) =>
  `Rs.${amount} debited from a/c XX0000 on ${date} to VPA ${vpa} UPI Ref ${ref}. -DEMO BANK`
const ownTransfer = (amount: string, date: string, account: string, ref: string) =>
  `Rs.${amount} debited from a/c XX0000 on ${date} to a/c ${account} UPI Ref ${ref}. -DEMO BANK`

describe('what an ignored format holds back (#279)', () => {
  const payment = formatOf(
    1,
    upiPayment('480.00', '09-05-26', 'booknook@okaxis', '612345678901'),
    upiPayment('<AMT>', '09-05-26', '<MERCHANT>', '612345678901'),
    PATTERN_STATUS.Approved
  )
  const transfer = formatOf(
    2,
    ownTransfer('5,000.00', '09-05-26', 'XX1111', '612345678902'),
    ownTransfer('<AMT>', '09-05-26', '<MERCHANT>', '612345678902'),
    PATTERN_STATUS.Rejected
  )
  const context = { activeCandidates: toMatchCandidates([payment]), rejectedCandidates: toMatchCandidates([transfer]) }

  it('reads the UPI payment with its approved format, and holds back the transfer', () => {
    const upi = sms(upiPayment('250.00', '11-05-26', 'leafcafe@okhdfc', '612345678903'))
    const own = sms(ownTransfer('5,000.00', '09-05-26', 'XX1111', '612345678902'))
    const query = formatQueryOf(upi.body)
    // Alike enough that, before #279, the ignored format held the payment back.
    const asInUse = findFormat(query, { activeCandidates: toMatchCandidates([transfer]), rejectedCandidates: [] })
    expect(asInUse).toMatchObject({ value: transfer, reading: null })
    expect(asInUse!.score).toBeGreaterThan(0.85)
    expect(findFormat(query, { ...context, activeCandidates: [] })).toBeNull()

    const result = triageSms([upi, own], context)

    expect(result.extracted).toEqual([
      expect.objectContaining({ sms: upi, patternId: 1, amount: 250, merchantRaw: 'leafcafe@okhdfc' }),
    ])
    expect(result.heldBack).toEqual([own])
  })

  it('still holds back another message of the ignored format, with another amount, date, reference and merchant', () => {
    const other = sms(ownTransfer('12,500.50', '28-06-26', 'XX2222', '698765432109'))
    expect(findFormat(formatQueryOf(other.body), context)).toMatchObject({ value: transfer, ignored: true })
    expect(triageSms([other], context).heldBack).toEqual([other])
  })

  it('lets a message that is only alike, and that no format reads, wait when it is a spend and go as noise when not', () => {
    // Alike to the transfer, with "to NEFT" where its template has "to a/c".
    const spend = sms(ownTransfer('750.00', '12-05-26', 'XX3333', '612345678904').replace('to a/c', 'to NEFT'))
    const notice = sms(
      ownTransfer('750.00', '12-05-26', 'XX3333', '612345678904').replace('debited from', 'may be taken from')
    )
    const ignoredOnly = { activeCandidates: [], rejectedCandidates: toMatchCandidates([transfer]) }
    expect(formatQueryOf(notice.body).direction).toBeNull()

    const result = triageSms([spend, notice], ignoredOnly)

    expect(result.heldBack).toEqual([])
    expect(result.candidates.map(({ sms: { id } }) => id)).toEqual([spend.id])
    expect(result.ignored).toBe(1)
  })

  describe('with no place for the merchant', () => {
    const fuel = (amount: string, shop: string, date: string) =>
      // "for", not "at": the normalizer keeps the shop's name, so two shops are alike and not the same.
      `Rs ${amount} spent on DEMO Bank Card XX1234 for ${shop} on ${date}. Avl Lmt Rs 49,520.00`
    const fuelFormat = formatOf(
      3,
      fuel('1,200.00', 'CITY FUELS', '14-08-26'),
      fuel('<AMT>', 'CITY FUELS', '14-08-26'),
      PATTERN_STATUS.Rejected
    )
    const cardFormat = formatOf(
      4,
      fuel('99.00', 'BOOK NOOK', '10-08-26'),
      fuel('<AMT>', '<MERCHANT>', '10-08-26'),
      PATTERN_STATUS.Approved
    )

    it('holds back what is alike, with another shop in it', () => {
      const other = sms(fuel('850.00', 'HIGHWAY PETROL', '20-08-26'))
      const held = triageSms([other], { activeCandidates: [], rejectedCandidates: toMatchCandidates([fuelFormat]) })
      expect(held.heldBack).toEqual([other])
    })

    it('holds back nothing that a format in use reads, but still its own shop', () => {
      const other = sms(fuel('850.00', 'HIGHWAY PETROL', '20-08-26'))
      const own = sms(fuel('640.00', 'CITY FUELS', '21-08-26'))
      const both = {
        activeCandidates: toMatchCandidates([cardFormat]),
        rejectedCandidates: toMatchCandidates([fuelFormat]),
      }

      const result = triageSms([other, own], both)

      expect(result.extracted.map(({ sms: { id }, merchantRaw }) => [id, merchantRaw])).toEqual([
        [other.id, 'HIGHWAY PETROL'],
      ])
      expect(result.heldBack).toEqual([own])
    })
  })

  it('gives a message that both read to the more alike format, and to the ignored one when equally alike', () => {
    const message = upiPayment('250.00', '11-05-26', 'leafcafe@okhdfc', '612345678903')
    const ignoredPayment = { ...payment, id: 5, status: PATTERN_STATUS.Rejected }
    const lessAlike = formatOf(
      6,
      `${upiPayment('99.00', '09-05-26', 'a@b', '612345678905')} Not you? Call 1800`,
      upiPayment('<AMT>', '09-05-26', '<MERCHANT>', '612345678905'),
      PATTERN_STATUS.Rejected
    )
    const pick = (inUse: TriagePattern[], ignored: TriagePattern[]) =>
      findFormat(formatQueryOf(message), {
        activeCandidates: toMatchCandidates(inUse),
        rejectedCandidates: toMatchCandidates(ignored),
      })

    expect(pick([payment], [ignoredPayment])).toMatchObject({ value: ignoredPayment, ignored: true })
    expect(pick([payment], [lessAlike])).toMatchObject({ value: payment, ignored: false })
    expect(pick([], [lessAlike])).toMatchObject({ value: lessAlike, ignored: true })
  })

  describe('isFreedFromIgnored: messages held back before #279', () => {
    const draft = { ...payment, status: PATTERN_STATUS.NeedsReview }
    const upi = formatQueryOf(upiPayment('250.00', '11-05-26', 'leafcafe@okhdfc', '612345678903'))

    it('frees one that an approved format reads and no ignored one holds back', () => {
      expect(isFreedFromIgnored(upi, context)).toBe(true)
    })

    it('keeps one that its ignored format still holds back', () => {
      expect(isFreedFromIgnored(formatQueryOf(ownTransfer('90.00', '12-05-26', 'XX9', '6123')), context)).toBe(false)
    })

    it('keeps one that is only alike, or that a format in use reads that is not approved yet', () => {
      const only = { activeCandidates: [], rejectedCandidates: toMatchCandidates([transfer]) }
      expect(isFreedFromIgnored(upi, only)).toBe(false)
      expect(isFreedFromIgnored(upi, { ...context, activeCandidates: toMatchCandidates([draft]) })).toBe(false)
    })

    it('frees money in that no ignored format of its own direction holds back', () => {
      const moneyIn = formatQueryOf(credited('5,000.00', '555'))
      const spendIgnored = format(TRANSACTION_TYPE.Debit, debited('<AMT>', '1'), 1)
      const creditIgnored = format(TRANSACTION_TYPE.Credit, credited('<AMT>', '2'), 2)
      expect(
        isFreedFromIgnored(moneyIn, { activeCandidates: [], rejectedCandidates: toMatchCandidates([spendIgnored]) })
      ).toBe(true)
      expect(
        isFreedFromIgnored(moneyIn, { activeCandidates: [], rejectedCandidates: toMatchCandidates([creditIgnored]) })
      ).toBe(false)
    })
  })
})
