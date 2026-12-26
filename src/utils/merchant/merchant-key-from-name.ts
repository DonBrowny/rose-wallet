// A masked card or account number: "4160XXXXXXXX1234", "XXXX XXXX XXXX 9876", "XX1234", "**1234".
// The leading group keeps the character before the match, since there is no lookbehind.
const MASKED_NUMBER = /(^|[^a-z0-9])[0-9x*]*[x*]{2,}[0-9x* ]*?\d{2,4}(?![a-z0-9])/g

// Four or more digits: refs, phone numbers, order ids. They change from one row to the
// next, so they must not be part of a key. Short runs stay ("7 eleven").
const LONG_DIGIT_RUN = /\d{4,}/g

/** The name has a masked card or account number in it. */
export function hasMaskedNumber(name: string): boolean {
  return name.toLowerCase().search(MASKED_NUMBER) !== -1
}

/** The name has a number in it that merchantKeyFromName drops. */
export function hasLongNumber(name: string): boolean {
  return name.search(LONG_DIGIT_RUN) !== -1
}

/**
 * Merchant key from a clean merchant name (the SMS path), and the normalization every
 * other key goes through, so keys from different sources compare: lowercase, masked
 * numbers and long digit runs removed, punctuation turned into spaces. Apostrophes are
 * dropped rather than spaced, so "Haldiram's" gives "haldirams".
 */
export function merchantKeyFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(MASKED_NUMBER, '$1 ')
    .replace(LONG_DIGIT_RUN, ' ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
