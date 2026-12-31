import { TRANSACTION_TYPE, type TransactionType } from '@/db/schema'
import { draftPatterns } from '@/services/sms-parsing/draft-patterns'
import { murmurHash32 } from '@/utils/hash/murmur32'
import type { SMSMessage } from 'rose-sms-reader'
import { isTransactionCandidate } from './is-transaction-candidate'
import { normalizeSMSTemplate } from './normalize-sms-template'
import { findFormat, toMatchCandidates, triageSms, type TriagePattern } from './triage-sms'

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
    const normalized = normalizeSMSTemplate(credited('480.00', '777'))
    expect(findFormat(normalized, TRANSACTION_TYPE.Credit, context)?.value).toBe(creditFormat)
    expect(
      findFormat(normalizeSMSTemplate(debited('1.00', '8')), TRANSACTION_TYPE.Credit, {
        ...context,
        activeCandidates: toMatchCandidates([spendFormat]),
      })
    ).toBeNull()
  })

  it('compares a message without a direction of its own with every format, as before', () => {
    const normalized = normalizeSMSTemplate(debited('480.00', '777'))
    expect(
      findFormat(normalized, null, { activeCandidates: toMatchCandidates([creditFormat]), rejectedCandidates: [] })
        ?.value
    ).toBe(creditFormat)
  })

  it('takes an ignored format first', () => {
    const normalized = normalizeSMSTemplate(debited('480.00', '777'))
    const ignored = format(TRANSACTION_TYPE.Debit, debited('<AMT>', '3'), 3)
    expect(
      findFormat(normalized, TRANSACTION_TYPE.Debit, { ...context, rejectedCandidates: toMatchCandidates([ignored]) })
    ).toMatchObject({ value: ignored, ignored: true })
  })
})
