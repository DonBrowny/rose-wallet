import { CATEGORIES } from '@/theme/expense-tokens'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { categoryLook, OTHER_LOOK, tokenLook } from '@/utils/category/category-look'

/** The design's ten categories, in the order 60-Expense-recategorise draws them, with ids 1 to 10. For stories. */
export const STORY_PICKER_CATEGORIES: PickerCategory[] = [
  CATEGORIES.food,
  CATEGORIES.grocery,
  CATEGORIES.travel,
  CATEGORIES.bills,
  CATEGORIES.shop,
  CATEGORIES.health,
  CATEGORIES.fun,
  CATEGORIES.home,
  CATEGORIES.gift,
  CATEGORIES.edu,
].map((token, index) => ({ id: index + 1, name: token.label, look: tokenLook(token) }))

/** The six chips 11-Manual-entry draws, in its order, with ids 1 to 6. For stories. */
export const STORY_ENTRY_CATEGORIES: PickerCategory[] = [
  CATEGORIES.food,
  CATEGORIES.travel,
  CATEGORIES.grocery,
  CATEGORIES.bills,
  CATEGORIES.fun,
  CATEGORIES.health,
].map((token, index) => ({ id: index + 1, name: token.label, look: tokenLook(token) }))

/** The user's own categories: letters for icons, Other, and a name too long for the row. For stories. */
export const STORY_OWN_CATEGORIES: PickerCategory[] = [
  { id: 1, name: 'Pets', look: categoryLook({ name: 'Pets', icon: null, colorSlot: 8 }) },
  { id: 2, name: 'Gym', look: categoryLook({ name: 'Gym', icon: null, colorSlot: 0 }) },
  { id: 3, name: 'Other', look: OTHER_LOOK },
  {
    id: 4,
    name: 'Weekend trips with the whole family and friends from college',
    look: categoryLook({ name: 'Weekend trips', icon: 'plane', colorSlot: 5 }),
  },
]

const DAY = 24 * 60 * 60 * 1000
// A fixed time, so the recent ones keep their order in every run.
const LAST_USED = Date.UTC(2026, 11, 14, 9)
// Days before LAST_USED each was last used, by id; the others never were.
const DAYS_AGO: Record<number, number> = { 2: 0, 1: 1, 3: 2, 4: 3, 12: 4 }
const EXPENSE_COUNTS = [84, 61, 52, 18, 23, 9, 14, 7, 3, 2, 31, 1, 12]

/**
 * Thirteen categories, one past the grid's twelve, as 71-Expense-recategorise-search draws them: the design's ten,
 * Other, Pets (1 expense) and Personal care (12 expenses, built in by the #123 decision), ids 1 to 13. Each has a
 * number of expenses; the latest used are Groceries, Food & dining, Transport, Bills and Pets. For stories.
 */
export const STORY_SEARCH_CATEGORIES: PickerCategory[] = [
  ...STORY_PICKER_CATEGORIES,
  { id: 11, name: 'Other', look: OTHER_LOOK },
  { id: 12, name: 'Pets', look: categoryLook({ name: 'Pets', icon: null, colorSlot: 6 }) },
  { id: 13, name: 'Personal care', look: categoryLook({ name: 'Personal care', icon: 'bath', colorSlot: 4 }) },
].map((category, index) => ({
  ...category,
  expenseCount: EXPENSE_COUNTS[index],
  lastUsed: category.id in DAYS_AGO ? LAST_USED - DAYS_AGO[category.id] * DAY : null,
}))
