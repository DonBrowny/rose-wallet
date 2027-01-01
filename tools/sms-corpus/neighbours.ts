import { bigrams } from '@/utils/pattern/bigrams'
import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import { extractWithTemplate, type PatternExtraction } from '@/utils/pattern/extract-with-template'
import { matchPattern, type MatchCandidate } from '@/utils/pattern/match-pattern'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { merchantWords } from './count-reading'
import type { LabelledMessage } from './labelled-message'

/** One message's template, made from it rightly tagged, on another message that a scan puts in its group. */
export interface NeighbourReading {
  from: LabelledMessage
  to: LabelledMessage
  /** `same`: the same bank and kind of message. Else another bank, or another kind (money in for money out…). */
  kind: 'same' | 'another bank' | 'another kind'
  read: PatternExtraction | null
}

/**
 * Every ordered pair of messages that `matchPattern()` groups together, with what the first one's template reads in the
 * second. Step 7b of the measurement of #238: a template may read a neighbour or not, but never with a wrong amount, and
 * never one of another bank or kind.
 */
export function readNeighbours(messages: readonly LabelledMessage[]): NeighbourReading[] {
  const candidates: MatchCandidate<LabelledMessage>[] = messages.map((value) => {
    const groupingPattern = normalizeSMSTemplate(value.body)
    return { value, groupingPattern, bigrams: bigrams(groupingPattern) }
  })
  return candidates.flatMap((from) => {
    const { value: message } = from
    if (typeof message.amount !== 'number' || message.class === 'none') return []
    const built = buildTemplateFromLabels([
      { body: message.body, amount: message.amount, merchant: merchantWords(message) },
    ])
    if (!built || built.accuracy !== 1) return []
    return candidates
      .filter((to) => to !== from && matchPattern(to.groupingPattern, [from]))
      .map(({ value: to }): NeighbourReading => {
        let kind: NeighbourReading['kind'] = 'same'
        if (to.bank !== message.bank) kind = 'another bank'
        else if (to.class !== message.class) kind = 'another kind'
        return { from: message, to, kind, read: extractWithTemplate(built.template, to.body) }
      })
  })
}
