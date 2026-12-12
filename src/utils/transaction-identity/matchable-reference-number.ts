import { normalizeReferenceNumber } from './normalize-reference-number'

// A UPI / IMPS reference has 12 digits and can lose up to 3 leading zeros when normalized
const MIN_MATCHABLE_LENGTH = 9
const MAX_MATCHABLE_LENGTH = 12

/**
 * Normalize a reference number and keep it only when it is strong enough to identify a
 * transaction (9 to 12 digits). Shorter values (debit card codes) and longer ones (ACH ids)
 * collide too easily, so they count as no reference.
 */
export function matchableReferenceNumber(value: string | number | null | undefined): string | undefined {
  const reference = normalizeReferenceNumber(value)
  if (!reference) return undefined
  if (reference.length < MIN_MATCHABLE_LENGTH || reference.length > MAX_MATCHABLE_LENGTH) return undefined
  return reference
}
