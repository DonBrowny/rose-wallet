import { bigrams, type Bigrams } from './bigrams'
import { diceSimilarity } from './dice-similarity'

export const GROUPING_MATCH_THRESHOLD = 0.8

export interface MatchCandidate<T> {
  value: T
  groupingPattern: string
  bigrams: Bigrams
}

export interface PatternMatch<T> {
  value: T
  score: number
}

/**
 * Match a normalized SMS template against candidate grouping patterns.
 * Exact string equality wins immediately; otherwise the best Dice similarity
 * above the threshold. Candidates whose length makes the threshold unreachable
 * are skipped without computing similarity.
 */
export function matchPattern<T>(normalizedSms: string, candidates: MatchCandidate<T>[]): PatternMatch<T> | null {
  if (!normalizedSms) return null

  for (const candidate of candidates) {
    if (candidate.groupingPattern === normalizedSms) {
      return { value: candidate.value, score: 1 }
    }
  }

  let best: PatternMatch<T> | null = null
  for (const match of alikeCandidates(normalizedSms, candidates)) {
    if (!best || match.score > best.score) best = match
  }
  return best
}

/** Every candidate from the threshold on, with its likeness, in the order given. */
function alikeCandidates<T>(normalizedSms: string, candidates: MatchCandidate<T>[]): PatternMatch<T>[] {
  const target = bigrams(normalizedSms)
  const alike: PatternMatch<T>[] = []

  for (const candidate of candidates) {
    const combined = target.total + candidate.bigrams.total
    if (combined === 0) continue

    const maxPossible = (2 * Math.min(target.total, candidate.bigrams.total)) / combined
    if (maxPossible < GROUPING_MATCH_THRESHOLD) continue

    const score = diceSimilarity(target, candidate.bigrams)
    if (score >= GROUPING_MATCH_THRESHOLD) alike.push({ value: candidate.value, score })
  }

  return alike
}

/**
 * Every candidate that is alike enough (from GROUPING_MATCH_THRESHOLD on), the most alike first (#276). An identical one
 * comes before all others, with a score of 1. Two that are equally alike keep the order `prefer` gives them, and
 * else the order of `candidates`. The first is the one matchPattern() returns, when `prefer` has no say.
 */
export function matchPatterns<T>(
  normalizedSms: string,
  candidates: MatchCandidate<T>[],
  prefer: (left: T, right: T) => number = () => 0
): PatternMatch<T>[] {
  if (!normalizedSms) return []

  const identical = candidates
    .filter((candidate) => candidate.groupingPattern === normalizedSms)
    .map(({ value }): PatternMatch<T> => ({ value, score: 1 }))
  const others = alikeCandidates(
    normalizedSms,
    candidates.filter((candidate) => candidate.groupingPattern !== normalizedSms)
  )
  const byLikeness = (left: PatternMatch<T>, right: PatternMatch<T>) =>
    right.score - left.score || prefer(left.value, right.value)
  return [...identical.sort(byLikeness), ...others.sort(byLikeness)]
}
