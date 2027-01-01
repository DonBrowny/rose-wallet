import { PATTERN_STATUS, TRANSACTION_TYPE, type Pattern, type TransactionType } from '@/db/schema'
import type { SMSMessage } from 'rose-sms-reader'
import { bigrams } from './bigrams'
import { readWithTemplate, type PatternExtraction } from './extract-with-template'
import { isTransactionCandidate } from './is-transaction-candidate'
import { matchPatterns, type MatchCandidate, type PatternMatch } from './match-pattern'
import { normalizeSMSTemplate } from './normalize-sms-template'
import { MERCHANT_PLACEHOLDER } from './placeholders'

/** The pattern fields triage reads. The status, when given, decides between two formats that are equally alike. */
export type TriagePattern = Pick<Pattern, 'id' | 'name' | 'type' | 'groupingPattern' | 'extractionPattern'> &
  Partial<Pick<Pattern, 'status'>>

export interface ExtractedSms {
  sms: SMSMessage
  patternId: number
  patternName: string
  type: TransactionType
  amount: number
  merchantRaw?: string
}

export interface CandidateSms {
  sms: SMSMessage
  normalized: string
  type: TransactionType
}

export interface SyncResult {
  /** Matched an active pattern and extracted a valid amount. */
  extracted: ExtractedSms[]
  /** Looks like a transaction but matched no pattern — input for discovery/review. */
  candidates: CandidateSms[]
  /** Belong to an ignored pattern: held back from review until the user brings it back. */
  heldBack: SMSMessage[]
  ignored: number
  totalRead: number
}

export interface TriageContext<P extends TriagePattern = TriagePattern> {
  activeCandidates: MatchCandidate<P>[]
  rejectedCandidates: MatchCandidate<P>[]
}

export function toMatchCandidates<P extends TriagePattern>(patternList: P[]): MatchCandidate<P>[] {
  return patternList
    .filter((p) => p.groupingPattern)
    .map((p) => ({ value: p, groupingPattern: p.groupingPattern, bigrams: bigrams(p.groupingPattern) }))
}

/** The format a message belongs to, whether that format is ignored, and what its template reads in the message. */
export interface FormatMatch<P> extends PatternMatch<P> {
  ignored: boolean
  /** The amount and the merchant, when the format is in use and its template reads an amount. Else null. */
  reading: PatternExtraction | null
}

/** The message as findFormat() compares it. */
export interface FormatQuery {
  body: string
  /** normalizeSMSTemplate() of the body. */
  normalized: string
  /** isTransactionCandidate() of the body. */
  direction: TransactionType | null
}

/** A message's body as findFormat() compares it. */
export function formatQueryOf(body: string): FormatQuery {
  return { body, normalized: normalizeSMSTemplate(body), direction: isTransactionCandidate(body) }
}

function ofDirection<P extends TriagePattern>(
  candidates: MatchCandidate<P>[],
  direction: TransactionType | null
): MatchCandidate<P>[] {
  return direction ? candidates.filter(({ value }) => value.type === direction) : candidates
}

/** Of two formats that are equally alike, the approved one first (#276, "Settle first"). */
function approvedFirst(left: TriagePattern, right: TriagePattern): number {
  const rank = (format: TriagePattern) => (format.status === PATTERN_STATUS.Approved ? 0 : 1)
  return rank(left) - rank(right)
}

/** A date, an amount, or a word of a status or a balance: what a merchant read by a less alike format may not hold. */
const NOT_A_NAME = [
  /\b\d{1,2}[-/.](?:\d{1,2}|[a-z]{3,9})[-/.]\d{2,4}\b/i,
  /(?:\brs\.?|\binr\b|₹)\s*\d/i,
  /\b\d[\d,]*\.\d{2}\b/,
  /\b(?:reversed|refunded|failed|declined|avl|avbl|available|bal|balance|lmt|limit)\b/i,
]

function saysMoreThanAName(merchant: string | undefined): boolean {
  return !!merchant && NOT_A_NAME.some((rule) => rule.test(merchant))
}

/** The format in use that reads a message (#276), or the most alike one with no reading, or null. */
function formatInUse<P extends TriagePattern>(
  { body, normalized, direction }: FormatQuery,
  context: TriageContext<P>
): FormatMatch<P> | null {
  const alike = matchPatterns(normalized, ofDirection(context.activeCandidates, direction), approvedFirst)
  let firstReader: FormatMatch<P> | null = null
  for (const [at, match] of alike.entries()) {
    const reading = readWithTemplate(match.value.extractionPattern, body)
    if (!reading?.values.amount) continue
    // A less alike format whose open merchant took in what the more alike one refused reads nothing (#276 review).
    if (at > 0 && saysMoreThanAName(reading.values.merchantRaw)) continue
    const found = { ...match, ignored: false, reading: reading.values }
    if (reading.strayWords === 0) return found
    firstReader ??= found
  }
  if (firstReader) return firstReader
  return alike[0] ? { ...alike[0], ignored: false, reading: null } : null
}

/**
 * Whether an ignored format that is alike enough holds a message back (#279): its normalized text is the same, or
 * its own template reads an amount, and a merchant that holds no date, amount or status. One with no place for the
 * merchant reads only the shop it was drafted from, so it also holds back what is alike, unless a format in use
 * reads the message.
 */
function holdsBack(match: PatternMatch<TriagePattern>, body: string, readInUse: boolean): boolean {
  if (match.score === 1) return true
  const { extractionPattern } = match.value
  if (readsAsItsOwn(extractionPattern, body)) return true
  return !readInUse && !extractionPattern.includes(MERCHANT_PLACEHOLDER)
}

/** An ignored format's template reads the message as its own: an amount, and a merchant that is only a name. */
export function readsAsItsOwn(template: string, body: string): boolean {
  const reading = readWithTemplate(template, body)?.values
  return !!reading?.amount && !saysMoreThanAName(reading.merchantRaw)
}

/**
 * The known format of a message. Of the formats in use that are alike enough, the most alike whose template reads an
 * amount in it (#276): an identical format that can't read it doesn't end the search. Whatever its status: an approved
 * one goes first only when both are equally alike. A reading that takes a stray changing word into the merchant
 * ("10:30; ASHA") comes after every one that takes none. A less alike format reads nothing whose merchant holds a date,
 * an amount or a word of a status or a balance: its open merchant took in what the more alike one refused. When none
 * reads it, the most alike, with no reading: linking gives the message to it, and triage passes it on.
 *
 * An ignored format takes the message only when it holds it back (holdsBack(), #279), and no format in use that reads
 * it is more alike. Equally alike, the ignored one wins: the user said so. Being alike alone is not enough.
 *
 * A message whose direction is known (`isTransactionCandidate()`) meets only the formats of that direction, so a
 * money-in format never reads or holds back a spend, and a spend format never reads money in. One without a direction
 * of its own meets them all. Triage and linking share this choice.
 */
export function findFormat<P extends TriagePattern>(
  query: FormatQuery,
  context: TriageContext<P>
): FormatMatch<P> | null {
  const inUse = formatInUse(query, context)
  const readInUse = !!inUse?.reading
  const holder = matchPatterns(query.normalized, ofDirection(context.rejectedCandidates, query.direction)).find(
    (match) => holdsBack(match, query.body, readInUse)
  )
  if (holder && (!readInUse || holder.score >= (inUse?.score ?? 0))) return { ...holder, ignored: true, reading: null }
  return inUse
}

/**
 * What becomes of a message held back by an ignored format (releaseHeldBack(), #279):
 * - `held`: an ignored format of its direction is still alike to it (the rule it was held back by), and the rule of
 *   today does not free it;
 * - `format-gone`: no ignored format is alike to it any more: the one that held it back was brought back, turned or
 *   merged. It returns as it was before it was held back;
 * - `freed`: a format that is still ignored is alike to it, but the rule of today frees it (isFreedFromIgnored).
 */
export function heldBackFate<P extends TriagePattern>(
  query: FormatQuery,
  context: TriageContext<P>
): 'held' | 'format-gone' | 'freed' {
  const alike = matchPatterns(query.normalized, ofDirection(context.rejectedCandidates, query.direction))
  if (alike.length === 0) return 'format-gone'
  return isFreedFromIgnored(query, context) ? 'freed' : 'held'
}

/**
 * Whether a message held back before #279 comes back into the queue: no ignored format holds it back by the rule of
 * today, and an approved format reads it, or it is money in, which the review never shows. One that is only alike to
 * an ignored format stays held back: the user was glad to be rid of it ("Settle first" of #279).
 */
export function isFreedFromIgnored<P extends TriagePattern>(query: FormatQuery, context: TriageContext<P>): boolean {
  const match = findFormat(query, context)
  if (match?.ignored) return false
  if (query.direction === TRANSACTION_TYPE.Credit) return true
  return !!match?.reading && match.value.status === PATTERN_STATUS.Approved
}

/**
 * Match each SMS against the known patterns once (findFormat): a rejected pattern's messages are
 * ignored, those an active pattern reads are extracted with its template, and the rest go through
 * the rule-based candidate filter. Pure: the app's sync and the local tools share it.
 */
export function triageSms<P extends TriagePattern>(messages: SMSMessage[], context: TriageContext<P>): SyncResult {
  const result: SyncResult = { extracted: [], candidates: [], heldBack: [], ignored: 0, totalRead: messages.length }

  for (const sms of messages) {
    const query = formatQueryOf(sms.body)
    const { normalized, direction: type } = query
    const match = findFormat(query, context)

    if (match?.ignored) {
      result.heldBack.push(sms)
      result.ignored += 1
      continue
    }

    if (match?.reading?.amount) {
      result.extracted.push({
        sms,
        patternId: match.value.id,
        patternName: match.value.name,
        type: match.value.type,
        amount: match.reading.amount,
        merchantRaw: match.reading.merchantRaw,
      })
      continue
    }
    // No alike format reads it (template drift, or a wording of its own): it goes on as a candidate instead of vanishing.

    if (type) {
      result.candidates.push({ sms, normalized, type })
    } else {
      result.ignored += 1
    }
  }

  return result
}
