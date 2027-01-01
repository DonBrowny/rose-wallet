/**
 * Sender IDs of business messages in India (the DLT header), as Android stores them:
 *
 *   AD-HDFCBK-S
 *   │  │      └ suffix: T (transactional) or S (service). P (promotional) and G (government) are dropped.
 *   │  └ header: the entity's code, 3 to 9 letters and digits (#280)
 *   └ two letters: the operator and circle
 *
 * A sender without the suffix (`AD-HDFCBK`, as senders were before mid-2025, or on a phone or network that leaves it
 * out) passes when it is in upper case and its code has a letter in it, so `AD-600000` and `Al-Amin` do not. A phone
 * number, a short code of digits, a contact's name, a bare header (`HDFCBK`) and a header without the two letters
 * (`HDFCBK-T`) never pass.
 *
 * This is a cheap pre-filter. Message formats and the rule-based candidate filter decide whether a message that
 * passes is a transaction.
 */

const CODE = '[A-Z0-9]{3,9}'
const WITH_SUFFIX = new RegExp(`^[A-Z]{2}-${CODE}-[TS]$`, 'i')
// Upper case only: banks send it so, and a hyphenated name (Al-Amin, Jo-Anne) must not pass.
const WITHOUT_SUFFIX = new RegExp(`^[A-Z]{2}-(?=[A-Z0-9]*[A-Z])${CODE}$`)

export function isTransactionalSender(sender: string): boolean {
  const trimmed = String(sender ?? '').trim()
  if (!trimmed) return false

  return WITH_SUFFIX.test(trimmed) || WITHOUT_SUFFIX.test(trimmed)
}

/** A sender the filter passes that has no -T or -S suffix (`AD-HDFCBK`). */
export function isSenderWithoutSuffix(sender: string): boolean {
  const trimmed = String(sender ?? '').trim()
  return WITHOUT_SUFFIX.test(trimmed)
}
