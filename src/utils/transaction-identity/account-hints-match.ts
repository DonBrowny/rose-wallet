const HINT_LENGTH = 4
const MIN_MATCH_LENGTH = 3

/**
 * Compare two account hints as a suffix match, because some banks show the last 3 digits
 * and others the last 4 ("234" matches "1234"). Full account numbers are cut to their last
 * 4 digits first. Hints shorter than 3 digits, or missing, never match.
 */
export function accountHintsMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  const left = toHint(a)
  const right = toHint(b)
  if (!left || !right) return false

  const [shorter, longer] = left.length <= right.length ? [left, right] : [right, left]
  if (shorter.length < MIN_MATCH_LENGTH) return false

  return longer.endsWith(shorter)
}

function toHint(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '').slice(-HINT_LENGTH)
}
