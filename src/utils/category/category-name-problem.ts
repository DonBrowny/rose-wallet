import { isNeutralCategoryName } from './built-in-look'
import { CATEGORY_NAME_MAX_LENGTH, sameCategoryName } from './close-category-match'

export type CategoryNameProblem =
  | { kind: 'empty' }
  | { kind: 'tooLong' }
  /** Other or Uncategorized: Rose's own, drawn neutral, and never renamed or deleted. */
  | { kind: 'reserved' }
  | { kind: 'taken'; takenBy: string }

/**
 * Why a category cannot be saved under this name, or null when it can. The name a category has now always can: one made
 * before the 20-character limit, or shared in other capitals, must not stop a change of icon or colour.
 */
export function categoryNameProblem(
  name: string,
  otherNames: readonly string[],
  currentName?: string
): CategoryNameProblem | null {
  const trimmed = name.trim()
  if (currentName !== undefined && trimmed === currentName.trim()) return null
  if (!trimmed) return { kind: 'empty' }
  if (trimmed.length > CATEGORY_NAME_MAX_LENGTH) return { kind: 'tooLong' }
  if (isNeutralCategoryName(trimmed)) return { kind: 'reserved' }
  const takenBy = otherNames.find((other) => sameCategoryName(other, trimmed))
  return takenBy ? { kind: 'taken', takenBy } : null
}
