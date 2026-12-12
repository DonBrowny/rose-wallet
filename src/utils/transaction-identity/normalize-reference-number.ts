/**
 * Normalize a bank reference number so values from different sources compare equal.
 * Keeps digits only and drops leading zeros, because some banks zero-pad the ref column
 * ("0000400212345678" → "400212345678").
 *
 * Returns undefined for values that are not a plain number (letters, as in NEFT UTRs or
 * "TRANSFER TO 0000000") and for all-zero values, since stripping letters would invent
 * a reference.
 */
export function normalizeReferenceNumber(value: string | number | null | undefined): string | undefined {
  if (value === null || value === undefined) return undefined

  const text = String(value).trim()
  if (!/^\d+$/.test(text)) return undefined

  const digits = text.replace(/^0+/, '')
  return digits === '' ? undefined : digits
}
