import type { SMSMessage } from 'rose-sms-reader'
import { TRANSACTION_TYPE } from '@/db/schema'
import { draftPatterns } from '@/services/sms-parsing/draft-patterns'
import { spendsIn } from '@/services/sms-parsing/review-queue'
import { SMSDataExtractor } from '@/services/sms-parsing/sms-data-extractor-service'
import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import { extractWithTemplate, type PatternExtraction } from '@/utils/pattern/extract-with-template'
import { formatDirection } from '@/utils/pattern/format-direction'
import { matchPattern } from '@/utils/pattern/match-pattern'
import { isCompletedSpend, isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { saysMoneyLeft } from '@/utils/pattern/says-money-left'
import {
  findFormat,
  formatQueryOf,
  readsAsItsOwn,
  toMatchCandidates,
  triageSms,
  type CandidateSms,
  type TriagePattern,
} from '@/utils/pattern/triage-sms'
import { extractAccountHint } from '@/utils/transaction-identity/extract-account-hint'
import { referenceFromRow } from '@/utils/transaction-identity/reference-from-row'
import type { LabelledMessage, MessageClass } from './labelled-message'
import { amountTextAt, nextMessage } from './next-message'

/** What Rose made of one message, with Rose's own functions called as the app calls them. */
export interface Reading {
  message: LabelledMessage
  /** In the review before any message format exists (`triageSms()`, then `spendsIn()`), and with what amount. */
  shown: { amount: number } | null
  /** In the review once every format that a scan drafts from these messages is in use. */
  shownAfterFormats: boolean
  /** Money out or in, by `isTransactionCandidate()`, which decides what `triageSms()` takes. */
  gate: 'debit' | 'credit' | null
  merchant: 'right' | 'other' | 'not counted'
  completed: boolean
  moneyLeft: boolean
  reference: string | undefined
  account: string | undefined
  /** A template from this message, rightly tagged, reads this same message right. Null: not counted. */
  readsOwn: boolean | null
  /** A template from this message, rightly tagged, reads the next message of its wording right. Null: not counted. */
  readsNext: boolean | null
  /** The format a scan drafts with this message in it, once per format: on its first message. Null on the others. */
  draft: DraftReading | null
  /** The amount this message's drafted format reads from it; null when it reads none or the message is in no draft. */
  draftAmount: number | null
  /** With a format from each other message rightly tagged in use (#276). Null: not counted (no amount, or no money). */
  alike: AlikeReading | null
}

/** What a drafted format makes of its messages (#277). */
export interface DraftReading {
  messages: number
  /** Its template reads every one of its messages right: the amount, and the merchant or none. */
  allRight: boolean
  /** How many different merchants its messages name. */
  names: number
  merchantPlace: boolean
}

/** How a format read a message: right, with a wrong amount, with another merchant, or not at all (null). */
export type FormatRead = 'right' | 'wrong amount' | 'other merchant' | null

/** A message among the formats of all the other messages, each made from its message rightly tagged. */
export interface AlikeReading {
  /** At least one format that is alike enough (`matchPatterns()`) reads it right. */
  readable: boolean
  /** What the format that findFormat() picks reads: the choice triage and linking make. */
  picked: FormatRead
  /** What the most alike format alone reads: the choice before #276. */
  mostAlike: FormatRead
  /**
   * With the formats of all the other messages ignored instead (#279): held back by one that is not the same and whose
   * template reads it not, and whether that one has a place for the merchant. Null: not held back so.
   */
  heldByLikeness: { withMerchant: boolean } | null
}

const FALLBACK_SENDER = 'AD-TESTBK-S'

function isRupees(message: LabelledMessage): boolean {
  return (message.currency ?? 'INR') === 'INR'
}

function toSms(message: LabelledMessage, at: number): SMSMessage {
  return {
    id: String(at + 1),
    body: message.body,
    address: FALLBACK_SENDER,
    date: (at + 1) * 1000,
    read: true,
    type: 1,
  }
}

function flat(text: string): string {
  return text.toLowerCase().replace(/\s+/g, '')
}

/** The words of the message a user would tag as its merchant, for what the library expects, or undefined. */
export function merchantWords(message: LabelledMessage): string | undefined {
  const { merchant, body } = message
  if (typeof merchant !== 'string') return undefined
  const verbatim = body.toLowerCase().indexOf(merchant.toLowerCase())
  if (verbatim >= 0) return body.slice(verbatim, verbatim + merchant.length)
  const words = merchant
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const loose = new RegExp(words.join('\\s+'), 'i').exec(body)
  if (loose) return loose[0]
  // The library writes "Acct XX001" or "Mobile XXXXX00000" where the message has only the number.
  const named = /^(?:Acct|Mobile)\s+(.+)$/.exec(merchant)?.[1]
  if (named && body.includes(named)) return named
  return undefined
}

function sameReference(read: string, wanted: string): boolean {
  const norm = (value: string) => value.replace(/^0+/, '').toUpperCase()
  return norm(read) === norm(wanted)
}

export function lastDigits(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '').slice(-4)
}

function readsBack(template: string, body: string, amount: number, merchant: string | undefined): boolean {
  return howRead(extractWithTemplate(template, body), amount, merchant) === 'right'
}

function howRead(read: PatternExtraction | null, amount: number, merchant: string | undefined): FormatRead {
  if (!read?.amount) return null
  if (read.amount !== amount) return 'wrong amount'
  const sameMerchant =
    merchant === undefined ? read.merchantRaw === undefined : flat(read.merchantRaw ?? '') === flat(merchant)
  return sameMerchant ? 'right' : 'other merchant'
}

/** A format from each message that has an amount and moved money, made from it rightly tagged, as the app stores it. */
function formatsOfMessages(messages: readonly LabelledMessage[]): Map<LabelledMessage, TriagePattern> {
  const formats = new Map<LabelledMessage, TriagePattern>()
  messages.forEach((message, id) => {
    const { amount, body } = message
    if (typeof amount !== 'number' || message.class === 'none') return
    const built = buildTemplateFromLabels([{ body, amount, merchant: merchantWords(message) }])
    if (!built || built.accuracy !== 1 || !built.template.includes('<AMT>')) return
    const type = formatDirection(built.template) ?? (message.class === 'in' ? 'credit' : 'debit')
    const groupingPattern = normalizeSMSTemplate(body)
    formats.set(message, { id, name: String(id), type, groupingPattern, extractionPattern: built.template })
  })
  return formats
}

/**
 * Each message with the formats of all the others in use, none ignored: what the format Rose picks reads in it, what
 * the most alike one alone read before #276, and whether any alike one reads it right. The message's own format is
 * left out: it would be identical, and read it.
 */
function readAmongFormats(messages: readonly LabelledMessage[]): Map<LabelledMessage, AlikeReading> {
  const formats = formatsOfMessages(messages)
  const candidates = toMatchCandidates([...formats.values()])
  const readings = new Map<LabelledMessage, AlikeReading>()
  for (const message of messages) {
    const { amount, body } = message
    if (typeof amount !== 'number' || message.class === 'none') continue
    const own = formats.get(message)
    const merchant = merchantWords(message)
    const query = formatQueryOf(body)
    const others = candidates.filter(
      ({ value }) => value !== own && (!query.direction || value.type === query.direction)
    )

    const readable = others.some(
      (candidate) =>
        matchPattern(query.normalized, [candidate]) !== null &&
        howRead(extractWithTemplate(candidate.value.extractionPattern, body), amount, merchant) === 'right'
    )
    const picked = findFormat(query, { activeCandidates: others, rejectedCandidates: [] })
    const mostAlike = matchPattern(query.normalized, others)
    const held = findFormat(query, { activeCandidates: [], rejectedCandidates: others })
    const template = held?.value.extractionPattern ?? ''
    const byLikeness = !!held?.ignored && held.score < 1 && !readsAsItsOwn(template, body)
    readings.set(message, {
      readable,
      picked: howRead(picked?.reading ?? null, amount, merchant),
      mostAlike: mostAlike && howRead(extractWithTemplate(mostAlike.value.extractionPattern, body), amount, merchant),
      heldByLikeness: byLikeness ? { withMerchant: template.includes('<MERCHANT>') } : null,
    })
  }
  return readings
}

/** A template from the message tagged right: whether it reads that same message right, and the next of its wording. */
function readsWithOwnTemplate(message: LabelledMessage): Pick<Reading, 'readsOwn' | 'readsNext'> {
  const { amount, body } = message
  if (typeof amount !== 'number' || message.class === 'none') return { readsOwn: null, readsNext: null }
  const merchant = merchantWords(message)
  const built = buildTemplateFromLabels([{ body, amount, merchant }])
  const readsOwn = !!built && built.accuracy === 1 && readsBack(built.template, body, amount, merchant)
  if (!built || !readsOwn || !built.template.includes('<AMT>')) return { readsOwn, readsNext: false }
  const mask = typeof message.account === 'string' ? message.account : undefined
  const own = mask && [mask, extractAccountHint(body)].find((each) => each && body.includes(each))
  const next = nextMessage(built.template, amountTextAt(body, built.template), merchant, own)
  return { readsOwn, readsNext: readsBack(built.template, next.body, next.amount, next.merchant) }
}

interface Drafted {
  /** The ids of the messages the review shows once every drafted format is in use. */
  shown: Set<number>
  /** By the id of each format's first message. */
  drafts: Map<number, DraftReading>
  /** By message id: the amount its format reads. */
  amounts: Map<number, number>
}

/** The formats a scan drafts from these messages, and the review once every one of them is in use. */
function draftFormats(messages: readonly LabelledMessage[], sms: readonly SMSMessage[]): Drafted {
  const candidates = sms.flatMap((each): CandidateSms[] => {
    const type = isTransactionCandidate(each.body)
    return type ? [{ sms: each, normalized: normalizeSMSTemplate(each.body), type }] : []
  })
  const drafts = draftPatterns(candidates)
  const active = toMatchCandidates(
    drafts.map((draft, id) => ({
      id,
      name: String(id),
      type: draft.patternType,
      groupingPattern: draft.groupingTemplate,
      extractionPattern: draft.template,
    }))
  )
  const after = triageSms([...sms], { activeCandidates: active, rejectedCandidates: [] })

  const readings = new Map<number, DraftReading>()
  const amounts = new Map<number, number>()
  for (const draft of drafts) {
    const ids = draft.transactions.map(({ smsId }) => smsId)
    const own = ids.map((id) => messages[id - 1])
    for (const id of ids) {
      const amount = extractWithTemplate(draft.template, messages[id - 1].body)?.amount
      if (amount !== undefined) amounts.set(id, amount)
    }
    const names = new Set(own.flatMap((message) => merchantWords(message) ?? []).map(flat))
    readings.set(Math.min(...ids), {
      messages: ids.length,
      allRight: own.every((message) => {
        const { body, amount } = message
        return typeof amount === 'number' && readsBack(draft.template, body, amount, merchantWords(message))
      }),
      names: names.size,
      merchantPlace: draft.template.includes('<MERCHANT>'),
    })
  }
  return { shown: new Set(spendsIn(after).map(({ smsId }) => smsId)), drafts: readings, amounts }
}

/** Reads every message as the app does. */
export function readMessages(messages: readonly LabelledMessage[]): Reading[] {
  const sms = messages.map(toSms)
  // The review with no message format known yet: every message goes the way of an unmatched candidate.
  const triaged = triageSms([...sms], { activeCandidates: [], rejectedCandidates: [] })
  const shown = new Map(spendsIn(triaged).map((spend) => [spend.smsId, spend]))
  const drafted = draftFormats(messages, sms)
  const amongFormats = readAmongFormats(messages)

  return messages.map((message, at) => {
    const smsId = at + 1
    const gate = isTransactionCandidate(message.body)
    const intent =
      (gate ?? (message.class === 'in' ? 'credit' : 'debit')) === TRANSACTION_TYPE.Credit ? 'income' : 'expense'
    const fields = SMSDataExtractor.extract(message.body, intent)
    const readMerchant = fields.merchant?.trim() ?? null
    const words = merchantWords(message)
    let merchant: Reading['merchant'] = 'not counted'
    if (words !== undefined && gate === (message.class === 'in' ? 'credit' : 'debit')) {
      const wanted = [flat(words), flat(message.merchant ?? '')]
      merchant = readMerchant && wanted.includes(flat(readMerchant)) ? 'right' : 'other'
    }
    const spend = shown.get(smsId)
    return {
      message,
      shown: spend ? { amount: spend.amount } : null,
      shownAfterFormats: drafted.shown.has(smsId),
      gate,
      merchant,
      completed: isCompletedSpend(message.body, readMerchant ?? ''),
      moneyLeft: saysMoneyLeft(message.body),
      reference: referenceFromRow(null, message.body) ?? undefined,
      account: extractAccountHint(message.body),
      ...readsWithOwnTemplate(message),
      draft: drafted.drafts.get(smsId) ?? null,
      draftAmount: drafted.amounts.get(smsId) ?? null,
      alike: amongFormats.get(message) ?? null,
    }
  })
}

/** How a count compares with its limit: at least, or at most. */
export type Side = 'at least' | 'at most'

interface CountRule {
  label: string
  side: Side
  /** The messages the count is out of. */
  of: (reading: Reading) => boolean
  /** The messages that count. */
  counts: (reading: Reading) => boolean
}

const isClass =
  (...classes: MessageClass[]) =>
  (reading: Reading) =>
    classes.includes(reading.message.class)
const money = isClass('out', 'in', 'second')

/** Every count, by its key in LIMITS. Change a rule only with the limits beside it. */
export const COUNT_RULES = {
  paymentsShown: {
    label: 'Finished payments shown as a spend',
    side: 'at least',
    of: isClass('out'),
    counts: (r) => r.shown !== null,
  },
  rupeePaymentsShown: {
    label: '… of them in rupees',
    side: 'at least',
    of: (r) => r.message.class === 'out' && isRupees(r.message),
    counts: (r) => r.shown !== null,
  },
  paymentsShownAfterFormats: {
    label: 'Finished payments shown after a scan for message formats',
    side: 'at least',
    of: isClass('out'),
    counts: (r) => r.shownAfterFormats,
  },
  rupeeAmountWrong: {
    label: 'Rupee amount wrong, of the payments shown',
    side: 'at most',
    of: (r) => r.message.class === 'out' && isRupees(r.message) && r.shown !== null,
    counts: (r) => r.shown?.amount !== r.message.amount,
  },
  foreignShown: {
    label: 'Foreign spends shown with a wrong rupee amount',
    side: 'at most',
    of: (r) => r.message.class === 'out' && !isRupees(r.message),
    // Rose keeps rupees only, and the message does not say how many: any amount shown is wrong.
    counts: (r) => r.shown !== null,
  },
  merchantRightOut: {
    label: 'Merchant right, money out (read as money out, merchant in the text)',
    side: 'at least',
    of: (r) => r.message.class === 'out' && r.merchant !== 'not counted',
    counts: (r) => r.merchant === 'right',
  },
  referenceRight: {
    label: 'Reference right',
    side: 'at least',
    of: (r) => money(r) && typeof r.message.reference === 'string',
    counts: (r) => !!r.reference && sameReference(r.reference, r.message.reference!),
  },
  referenceWrong: {
    label: 'Reference wrong, or read where there is none',
    side: 'at most',
    of: (r) => money(r) && r.message.reference !== undefined,
    counts: (r) => !!r.reference && (r.message.reference === null || !sameReference(r.reference, r.message.reference!)),
  },
  accountRight: {
    label: 'Account digits right',
    side: 'at least',
    of: (r) => money(r) && typeof r.message.account === 'string',
    counts: (r) => !!r.account && lastDigits(r.account) === lastDigits(r.message.account),
  },
  accountWrong: {
    label: 'Account digits wrong',
    side: 'at most',
    of: (r) => money(r) && typeof r.message.account === 'string',
    counts: (r) => !!r.account && lastDigits(r.account) !== lastDigits(r.message.account),
  },
  completedOut: {
    label: 'isCompletedSpend() true, finished payment',
    side: 'at least',
    of: isClass('out'),
    counts: (r) => r.completed,
  },
  completedIn: {
    label: 'isCompletedSpend() true, money in',
    side: 'at most',
    of: isClass('in'),
    counts: (r) => r.completed,
  },
  completedSecond: {
    label: 'isCompletedSpend() true, second report',
    side: 'at most',
    of: isClass('second'),
    counts: (r) => r.completed,
  },
  completedNone: {
    label: 'isCompletedSpend() true, no money moved',
    side: 'at most',
    of: isClass('none'),
    counts: (r) => r.completed,
  },
  moneyLeftIn: {
    label: 'saysMoneyLeft() true, money in',
    side: 'at most',
    of: isClass('in'),
    counts: (r) => r.moneyLeft,
  },
  inShown: {
    label: 'Money in shown as a spend',
    side: 'at most',
    of: isClass('in'),
    counts: (r) => r.shown !== null,
  },
  inShownAfterFormats: {
    label: '… after a scan for message formats',
    side: 'at most',
    of: isClass('in'),
    counts: (r) => r.shownAfterFormats,
  },
  secondShown: {
    label: 'Second report shown as a spend',
    side: 'at most',
    of: isClass('second'),
    counts: (r) => r.shown !== null,
  },
  secondShownAfterFormats: {
    label: '… after a scan for message formats',
    side: 'at most',
    of: isClass('second'),
    counts: (r) => r.shownAfterFormats,
  },
  noneShown: {
    label: 'No money moved, shown as a spend',
    side: 'at most',
    of: isClass('none'),
    counts: (r) => r.shown !== null,
  },
  noneShownAfterFormats: {
    label: '… after a scan for message formats',
    side: 'at most',
    of: isClass('none'),
    counts: (r) => r.shownAfterFormats,
  },
  readsOwnOut: {
    label: 'A format from one rightly tagged message reads that same message, money out',
    side: 'at least',
    of: isClass('out'),
    counts: (r) => r.readsOwn === true,
  },
  readsOwnIn: {
    label: '… money in',
    side: 'at least',
    of: isClass('in'),
    counts: (r) => r.readsOwn === true,
  },
  readsNextOut: {
    label: 'A format from one rightly tagged message reads the next of its wording, money out',
    side: 'at least',
    of: isClass('out'),
    counts: (r) => r.readsNext === true,
  },
  readsNextIn: {
    label: '… money in',
    side: 'at least',
    of: isClass('in'),
    counts: (r) => r.readsNext === true,
  },
  draftsRight: {
    label: 'Drafted formats with several messages that read all of them right',
    side: 'at least',
    of: (r) => (r.draft?.messages ?? 0) >= 2,
    counts: (r) => r.draft?.allRight === true,
  },
  draftsNamesPlaced: {
    label: 'Drafted formats whose messages name two or more merchants, with a place for the merchant',
    side: 'at least',
    of: (r) => (r.draft?.names ?? 0) >= 2,
    counts: (r) => r.draft?.merchantPlace === true,
  },
  draftAmountWrong: {
    label: 'A drafted format reads another amount than the message’s, of the payments and money in it reads',
    side: 'at most',
    of: (r) => money(r) && typeof r.message.amount === 'number' && r.draftAmount !== null,
    counts: (r) => r.draftAmount !== r.message.amount,
  },
  readByAlikeFormat: {
    label: 'With a format from each other message in use: a message an alike one reads right is read right',
    side: 'at least',
    of: (r) => r.alike?.readable === true,
    counts: (r) => r.alike?.picked === 'right',
  },
  alikeReadLost: {
    label: '… one the most alike format alone read right, read otherwise',
    side: 'at most',
    of: (r) => r.alike?.mostAlike === 'right',
    counts: (r) => r.alike?.picked !== 'right',
  },
  alikeAmountWrong: {
    label: '… read with a wrong amount',
    side: 'at most',
    of: (r) => r.alike !== null,
    counts: (r) => r.alike?.picked === 'wrong amount',
  },
  heldBackByLikeness: {
    label: 'With a format from each other message ignored: held back by one that is not the same and does not read it',
    side: 'at most',
    of: (r) => r.alike !== null,
    counts: (r) => r.alike?.heldByLikeness != null,
  },
  heldBackByLikenessWithMerchant: {
    label: '… by one with a place for the merchant',
    side: 'at most',
    of: (r) => r.alike !== null,
    counts: (r) => r.alike?.heldByLikeness?.withMerchant === true,
  },
} satisfies Record<string, CountRule>

export type CountKey = keyof typeof COUNT_RULES

export interface Count {
  key: CountKey
  label: string
  side: Side
  count: number
  of: number
  /** By bank, for the messages that name one. */
  byBank: Record<string, { count: number; of: number }>
  /** The ids of the messages on the wrong side: those that miss for "at least", those that count for "at most". */
  wrongSide: string[]
}

export function countReadings(readings: readonly Reading[]): Count[] {
  return (Object.entries(COUNT_RULES) as [CountKey, CountRule][]).map(([key, rule]) => {
    const of = readings.filter(rule.of)
    const byBank: Count['byBank'] = {}
    for (const reading of of) {
      const bank = reading.message.bank
      if (!bank) continue
      byBank[bank] ??= { count: 0, of: 0 }
      byBank[bank].of += 1
      if (rule.counts(reading)) byBank[bank].count += 1
    }
    const counted = of.filter(rule.counts)
    const wrongSide = (rule.side === 'at least' ? of.filter((each) => !rule.counts(each)) : counted).map(
      ({ message }) => message.id
    )
    return { key, label: rule.label, side: rule.side, count: counted.length, of: of.length, byBank, wrongSide }
  })
}
