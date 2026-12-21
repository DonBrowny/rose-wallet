import { CATEGORIES } from '@/theme/expense-tokens'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { tokenLook } from '@/utils/category/category-look'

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
