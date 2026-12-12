/**
 * A cue word, optional "no." / "ending (with|in)", an optional mask (X, *, .), then digits.
 * Matches "A/c XX1234", "A/C *1234", "a/c no. XXXXXX1234", "Acct XX123", "Card x1234",
 * "Card ending 1234", "HDFC Bank XX1234".
 */
const ACCOUNT_HINT =
  /\b(a\/c|acct|account|card|bank)\b\.?(?:\s*(?:no|number)\b\.?)?(?:\s*ending(?:\s+(?:with|in))?)?\s*:?\s*([x*.]*)(\d{3,})(?!\d)(?![.,]\d)/gi

const HINT_LENGTH = 4

/**
 * Read the user's account or card hint from an SMS body or a statement narration.
 * Returns the trailing digits (up to 4) of the first account or card number, or undefined.
 * "Bank" counts as a cue only before a masked number ("HDFC Bank XX1234"), so phone
 * numbers and branch codes after a bank name are not read as accounts.
 */
export function extractAccountHint(text: string | null | undefined): string | undefined {
  if (!text) return undefined

  for (const match of text.matchAll(ACCOUNT_HINT)) {
    const [, cue, mask, digits] = match
    if (cue.toLowerCase() === 'bank' && mask === '') continue
    return digits.slice(-HINT_LENGTH)
  }

  return undefined
}
