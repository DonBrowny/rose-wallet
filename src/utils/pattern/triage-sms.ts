import { PATTERN_STATUS, type Pattern, type TransactionType } from '@/db/schema'
import type { SMSMessage } from 'rose-sms-reader'
import { bigrams } from './bigrams'
import { readWithTemplate, type PatternExtraction } from './extract-with-template'
import { isTransactionCandidate } from './is-transaction-candidate'
import { matchPattern, matchPatterns, type MatchCandidate, type PatternMatch } from './match-pattern'
import { normalizeSMSTemplate } from './normalize-sms-template'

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

/**
 * The known format of a message. An ignored one first, by likeness alone (until #279). Then, of the formats in use
 * that are alike enough, the most alike whose template reads an amount in it (#276): an identical format that can't
 * read it doesn't end the search. Whatever its status: an approved one goes first only when both are equally alike.
 * A reading that takes a stray changing word into the merchant ("10:30; ASHA") comes after every one that takes
 * none. A less alike format reads nothing whose merchant holds a date, an amount or a word of a status or a balance:
 * its open merchant took in what the more alike one refused. When none reads it, the most alike, with no reading: linking gives the message to it, and triage passes it on.
 *
 * A message whose direction is known (`isTransactionCandidate()`) meets only the formats of that direction, so a
 * money-in format never reads or holds back a spend, and a spend format never reads money in. One without a direction
 * of its own meets them all. Triage and linking share this choice.
 */
export function findFormat<P extends TriagePattern>(
  { body, normalized, direction }: FormatQuery,
  context: TriageContext<P>
): FormatMatch<P> | null {
  const ignored = matchPattern(normalized, ofDirection(context.rejectedCandidates, direction))
  if (ignored) return { ...ignored, ignored: true, reading: null }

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
