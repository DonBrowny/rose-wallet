import type { CategoryToken } from '@/theme/expense-tokens'
import type { LucideIcon } from 'lucide-react-native'
import { CircleDashed, Shapes } from 'lucide-react-native'
import { isNeutralCategoryName, normalizeCategoryName } from './built-in-look'
import { CATEGORY_ICONS, isCategoryIconKey } from './category-icons'

/** An icon on the colour pair of a slot (an index into theme.categories). */
export interface CategoryIconLook {
  kind: 'icon'
  icon: LucideIcon
  slot: number
}

/** The name's first letter, for a category with no icon, on the colour pair of a slot. */
export interface CategoryLetterLook {
  kind: 'letter'
  letter: string
  slot: number
}

/** Other, and an expense with no category: an icon with no colour of its own. */
export interface CategoryNeutralLook {
  kind: 'neutral'
  icon: LucideIcon
}

/** How a category is drawn: what CategoryTile takes. */
export type CategoryLook = CategoryIconLook | CategoryLetterLook | CategoryNeutralLook

/** Other: the catch-all category. */
export const OTHER_LOOK: CategoryNeutralLook = { kind: 'neutral', icon: Shapes }

/** An expense with no category. */
export const UNCATEGORIZED_LOOK: CategoryNeutralLook = { kind: 'neutral', icon: CircleDashed }

/** The columns of a categories row that decide its look. */
export interface CategoryLookSource {
  name: string
  /** A key of CATEGORY_ICONS, or null for the letter. A key the app does not know shows the letter. */
  icon: string | null
  colorSlot: number
}

/** The first letter of a name, in capitals: "pets" is "P". A name with no letter shows "?". */
export function categoryLetter(name: string): string {
  const first = Array.from(name.trim())[0]
  return first ? first.toLocaleUpperCase() : '?'
}

/**
 * How to draw a category: its icon on its slot, its first letter on its slot, or the neutral look
 * for Other. `null` is an expense with no category, drawn as Uncategorized.
 */
export function categoryLook(category: CategoryLookSource | null): CategoryLook {
  if (!category) return UNCATEGORIZED_LOOK
  if (isNeutralCategoryName(category.name)) {
    return normalizeCategoryName(category.name) === 'other' ? OTHER_LOOK : UNCATEGORIZED_LOOK
  }
  if (isCategoryIconKey(category.icon)) {
    return { kind: 'icon', icon: CATEGORY_ICONS[category.icon], slot: category.colorSlot }
  }
  return { kind: 'letter', letter: categoryLetter(category.name), slot: category.colorSlot }
}

/** The look of one of the design's ten (`CATEGORIES.food`), for the gallery and the screens' defaults. */
export function tokenLook(token: CategoryToken): CategoryIconLook {
  return { kind: 'icon', icon: token.icon, slot: token.slot }
}

/** The fields an expense query returns about its category (categoryLookColumns). */
export interface ExpenseCategoryFields {
  categoryName: string
  categoryIcon: string | null
  /** null when the expense has no category. */
  categoryColorSlot: number | null
}

/** The look of an expense's category; Uncategorized when it has none. */
export function expenseCategoryLook(expense: ExpenseCategoryFields): CategoryLook {
  if (expense.categoryColorSlot == null) return UNCATEGORIZED_LOOK
  return categoryLook({
    name: expense.categoryName,
    icon: expense.categoryIcon,
    colorSlot: expense.categoryColorSlot,
  })
}

/** The slot a bar takes its colour from: null for the neutral look, which has none. */
export function lookSlot(look: CategoryLook): number | null {
  return look.kind === 'neutral' ? null : look.slot
}
