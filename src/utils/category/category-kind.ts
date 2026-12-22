import { builtInLook, isNeutralCategoryName } from './built-in-look'

/**
 * What can change about a category (#123, user decision 21 Dec 2026):
 * - `yours`: name, icon and colour, and it can be deleted;
 * - `builtIn`: a name from the known lists of #104 (builtInLook). Icon and colour only; never deleted;
 * - `fixed`: Other (and Uncategorized), drawn neutral, where a deleted category's expenses go. Nothing changes.
 */
export type CategoryKind = 'yours' | 'builtIn' | 'fixed'

export function categoryKind(name: string): CategoryKind {
  if (isNeutralCategoryName(name)) return 'fixed'
  return builtInLook(name) ? 'builtIn' : 'yours'
}
