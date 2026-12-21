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
