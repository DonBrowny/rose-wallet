import type { Pattern, TransactionType } from '@/db/schema'
import type { SMSMessage } from 'rose-sms-reader'
import { bigrams } from './bigrams'
import { extractWithTemplate } from './extract-with-template'
import { isTransactionCandidate } from './is-transaction-candidate'
import { matchPattern, type MatchCandidate, type PatternMatch } from './match-pattern'
import { normalizeSMSTemplate } from './normalize-sms-template'

/** The pattern fields triage reads. */
export type TriagePattern = Pick<Pattern, 'id' | 'name' | 'type' | 'groupingPattern' | 'extractionPattern'>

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

/** The format a message belongs to, and whether that format is ignored. */
export interface FormatMatch<P> extends PatternMatch<P> {
  ignored: boolean
}

function ofDirection<P extends TriagePattern>(
  candidates: MatchCandidate<P>[],
  direction: TransactionType | null
): MatchCandidate<P>[] {
  return direction ? candidates.filter(({ value }) => value.type === direction) : candidates
}

/**
 * The known format of a message: an ignored one first, then one in use. A message whose direction is known
 * (`isTransactionCandidate()`) meets only the formats of that direction, so a money-in format never reads or holds back
 * a spend, and a spend format never reads money in. One without a direction of its own meets them all.
 */
export function findFormat<P extends TriagePattern>(
  normalized: string,
  direction: TransactionType | null,
  context: TriageContext<P>
): FormatMatch<P> | null {
  const ignored = matchPattern(normalized, ofDirection(context.rejectedCandidates, direction))
  if (ignored) return { ...ignored, ignored: true }
  const active = matchPattern(normalized, ofDirection(context.activeCandidates, direction))
  return active && { ...active, ignored: false }
}

/**
 * Match each SMS against the known patterns once (findFormat): a rejected pattern's messages are
 * ignored, an active pattern's are extracted with its template, and the rest go through
 * the rule-based candidate filter. Pure: the app's sync and the local tools share it.
 */
export function triageSms<P extends TriagePattern>(messages: SMSMessage[], context: TriageContext<P>): SyncResult {
  const result: SyncResult = { extracted: [], candidates: [], heldBack: [], ignored: 0, totalRead: messages.length }

  for (const sms of messages) {
    const normalized = normalizeSMSTemplate(sms.body)
    const type = isTransactionCandidate(sms.body)
    const match = findFormat(normalized, type, context)

    if (match?.ignored) {
      result.heldBack.push(sms)
      result.ignored += 1
      continue
    }

    if (match) {
      const extraction = extractWithTemplate(match.value.extractionPattern, sms.body)
      if (extraction?.amount) {
        result.extracted.push({
          sms,
          patternId: match.value.id,
          patternName: match.value.name,
          type: match.value.type,
          amount: extraction.amount,
          merchantRaw: extraction.merchantRaw,
        })
        continue
      }
      // Grouping matched but extraction failed — likely template drift.
      // Fall through so the message resurfaces as a candidate instead of vanishing.
    }

    if (type) {
      result.candidates.push({ sms, normalized, type })
    } else {
      result.ignored += 1
    }
  }

  return result
}
