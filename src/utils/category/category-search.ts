import { normalizeCategoryName } from './built-in-look'
import { categoryNameProblem } from './category-name-problem'
import { closeCategoryMatch, sameCategoryName } from './close-category-match'

/** Up to this many categories a picker shows them all; past it, it becomes the search (71). */
export const CATEGORY_GRID_LIMIT = 12

/** True when a picker with this many categories is the search (71) and not the grid or the chips. */
export function usesCategorySearch(count: number): boolean {
  return count > CATEGORY_GRID_LIMIT
}

export interface SearchableCategory {
  id: number
  name: string
  /** When an expense was last filed under it, in ms. Null or left out: never. */
  lastUsed?: number | null
}

/**
 * The categories to show before anything is typed: the `limit` used most lately, ties and the never used in the order
 * given. The chosen one comes first when it is not among them, so it is always in sight.
 */
export function recentCategories<T extends SearchableCategory>(
  categories: readonly T[],
  selectedId: number | null,
  limit: number
): T[] {
  const recent = categories
    .map((category, index) => ({ category, index }))
    .sort((a, b) => (b.category.lastUsed ?? -1) - (a.category.lastUsed ?? -1) || a.index - b.index)
    .slice(0, limit)
    .map(({ category }) => category)
  const selected = categories.find(({ id }) => id === selectedId)
  if (!selected || recent.includes(selected)) return recent
  return [selected, ...recent.slice(0, limit - 1)]
}

/** Lower case words, '&' read as 'and': "Food & Dining" is ["food", "and", "dining"]. */
function words(name: string): string[] {
  return normalizeCategoryName(name)
    .normalize('NFC')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
}

/** The words to match on: without the "and" (or "&") that joins others, which would find every "Food & dining". */
function matchWords(name: string): string[] {
  const all = words(name)
  return all.length > 1 ? all.filter((word) => word !== 'and') : all
}

/** A typed word finds a word of the name that starts with it, or, from three letters, has it inside. */
function wordMatches(typed: string, word: string): boolean {
  return word.startsWith(typed) || (typed.length >= 3 && word.includes(typed))
}

/**
 * How well a name matches the typed words, higher first, or null when it does not. The same name wins, then a name
 * that starts with what was typed, then the more typed words found, then a match on an earlier typed word ("Pet care"
 * finds Pets before Personal care).
 */
function score(typed: string, typedWords: readonly string[], name: string): number[] | null {
  if (sameCategoryName(typed, name)) return [3]
  const nameWords = matchWords(name)
  const found = typedWords.map((typedWord) => nameWords.some((word) => wordMatches(typedWord, word)))
  const count = found.filter(Boolean).length
  if (count === 0) return null
  const starts = normalizeCategoryName(name).startsWith(normalizeCategoryName(typed)) ? 2 : 1
  return [starts, count, -found.indexOf(true)]
}

function compare(a: number[], b: number[]): number {
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const difference = (b[index] ?? 0) - (a[index] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

export interface CategorySearchResult<T> {
  /** The trimmed name "Create “…”" offers, or null: empty, a name a category has in any capitals, or Other. */
  create: string | null
  /** The closest categories first: the same name, names found by their words, then one a typo away. */
  matches: T[]
}

/**
 * What the search shows for a typed name (71): "Create “Pet care”" first, unless a category has that name in any
 * capitals, then up to `limit` close matches. Nothing typed: nothing to show.
 */
export function searchCategories<T extends SearchableCategory>(
  typed: string,
  categories: readonly T[],
  limit: number
): CategorySearchResult<T> {
  const trimmed = typed.trim()
  if (!trimmed) return { create: null, matches: [] }
  const names = categories.map(({ name }) => name)
  const typedWords = matchWords(trimmed)
  const scored = categories
    .map((category, index) => ({ category, index, score: score(trimmed, typedWords, category.name) }))
    .filter((entry): entry is { category: T; index: number; score: number[] } => entry.score !== null)
    .sort((a, b) => compare(a.score, b.score) || a.index - b.index)
    .map(({ category }) => category)
  const typo = closeCategoryMatch(trimmed, names)
  const typoCategory = typo && categories.find(({ name }) => name === typo.name)
  const matches = typoCategory && !scored.includes(typoCategory) ? [...scored, typoCategory] : scored
  return {
    create: categoryNameProblem(trimmed, names) ? null : trimmed,
    matches: matches.slice(0, limit),
  }
}
