// 16 (NEFT) to 22 (RTGS) characters, starting with the bank's letters
const UTR = /^[A-Z]{2}[A-Z0-9]{14,20}$/
const MIN_DIGITS = 8

/**
 * Normalize an NEFT / RTGS UTR ("HDFCN52024012345678", "SBIN424123456789") to upper case.
 * Returns undefined for anything that is not UTR-shaped: plain numbers (UPI refs, account
 * numbers), names, IFSC codes, and tokens with fewer than 8 digits.
 */
export function normalizeUtr(value: string | null | undefined): string | undefined {
  const text = (value ?? '').trim().toUpperCase()
  if (!UTR.test(text)) return undefined
  if ((text.match(/\d/g) ?? []).length < MIN_DIGITS) return undefined
  return text
}
