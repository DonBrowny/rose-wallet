import { normalizeCategoryName } from './built-in-look'

/** The longest name a new category can have (#122). */
export const CATEGORY_NAME_MAX_LENGTH = 20

export interface CloseCategoryMatch {
  /** The existing category's name, as it is stored. */
  name: string
  /** The same name in other capitals or spacing: using it is the only choice, never a second category. */
  exact: boolean
}

/**
 * Letters (with their marks, so "दवा" and "दावा" stay apart) and digits only, lower case, '&' read as 'and':
 * "Food & Dining" is "foodanddining". A name with none, such as "🐶", is its own key.
 */
function key(name: string): string {
  const normalized = normalizeCategoryName(name).normalize('NFC')
  return normalized.replace(/[^\p{L}\p{M}\p{N}]/gu, '') || normalized
}

/** True when two names are the same category name, ignoring capitals, spacing and punctuation. */
export function sameCategoryName(a: string, b: string): boolean {
  const left = key(a)
  return left.length > 0 && left === key(b)
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    previous = current
  }
  return previous[b.length]
}

function commonPrefix(a: string, b: string): number {
  let length = 0
  while (length < a.length && length < b.length && a[length] === b[length]) length++
  return length
}

/**
 * How far apart two keys are, or null when they are not close. Close: one is the start of the other ("Pet" and
 * "Pets"), they start alike for most of the shorter ("Grocery" and "Groceries" share "grocer"), or they are a typo
 * apart (one letter in a short name, two in a long one).
 */
function distance(typed: string, existing: string): number | null {
  const shorter = Math.min(typed.length, existing.length)
  if (shorter < 3) return null
  const edits = editDistance(typed, existing)
  const prefix = commonPrefix(typed, existing)
  if (prefix === shorter || (prefix >= 5 && prefix >= shorter * 0.75)) return edits
  if (edits <= (shorter >= 7 ? 2 : 1) && shorter >= 4) return edits
  return null
}

/**
 * The existing category a typed name most likely means (67: "Groceries already exists"), or null. The same name in
 * other capitals comes first; then the closest name. Ties go to the first in `names`.
 */
export function closeCategoryMatch(typed: string, names: readonly string[]): CloseCategoryMatch | null {
  const wanted = key(typed)
  if (!wanted) return null
  const exact = names.find((name) => key(name) === wanted)
  if (exact !== undefined) return { name: exact, exact: true }

  let best: { name: string; distance: number } | null = null
  for (const name of names) {
    const apart = distance(wanted, key(name))
    if (apart !== null && (best === null || apart < best.distance)) best = { name, distance: apart }
  }
  return best && { name: best.name, exact: false }
}
