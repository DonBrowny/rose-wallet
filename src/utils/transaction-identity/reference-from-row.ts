import { extractReferenceNumber } from './extract-reference-number'
import { extractUtr } from './extract-utr'
import { normalizeReferenceNumber } from './normalize-reference-number'
import { normalizeUtr } from './normalize-utr'

/**
 * The reference to store for a row: the ref column when it holds a reference or a UTR,
 * else the one read from the narration. Normalized (digits without leading zeros, or an
 * upper-case UTR); undefined when neither has one.
 */
export function referenceFromRow(refColumn: string | null | undefined, narration: string | null | undefined) {
  const fromColumn = normalizeReferenceNumber(refColumn) ?? normalizeUtr(refColumn)
  if (fromColumn) return fromColumn
  return extractReferenceNumber(narration) ?? extractUtr(narration)
}
