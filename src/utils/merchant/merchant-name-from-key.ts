/**
 * Display name for a merchant created from a merchant key: each word capitalized
 * ("sunrise da" → "Sunrise Da"). A UPI handle ("shop@okbank") is kept as it is.
 */
export function merchantNameFromKey(key: string): string {
  if (key.includes('@')) return key
  return key.replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
}
