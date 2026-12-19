import { CATEGORIES } from '@/theme/expense-tokens'
import type { CategoryIconKey } from './category-icons'

/** The look a category with a known name starts with: an icon, and the colour slot it prefers. */
export interface BuiltInLook {
  icon: CategoryIconKey
  /** Index into theme.categories. Taken only while no other category has it (see nextColorSlot). */
  slot: number
}

/** Lower case, '&' read as 'and', one space between words: "Food  &  Dining " is "food and dining". */
export function normalizeCategoryName(name: string): string {
  return name.toLowerCase().replace(/&/g, ' and ').replace(/\s+/g, ' ').trim()
}

const food: BuiltInLook = { icon: 'utensils', slot: CATEGORIES.food.slot }
const transport: BuiltInLook = { icon: 'car', slot: CATEGORIES.travel.slot }

// Keys are normalized names. The design's ten first, then the names onboarding suggested before the
// redesign (src/constants/categories.ts). Users keep their names; only the look is added.
const BUILT_IN_LOOKS: Record<string, BuiltInLook> = {
  'food and dining': food,
  groceries: { icon: 'shopping-cart', slot: CATEGORIES.grocery.slot },
  transport,
  bills: { icon: 'receipt', slot: CATEGORIES.bills.slot },
  shopping: { icon: 'shopping-bag', slot: CATEGORIES.shop.slot },
  health: { icon: 'heart-pulse', slot: CATEGORIES.health.slot },
  entertainment: { icon: 'clapperboard', slot: CATEGORIES.fun.slot },
  'rent and home': { icon: 'house', slot: CATEGORIES.home.slot },
  gifts: { icon: 'gift', slot: CATEGORIES.gift.slot },
  learning: { icon: 'book-open', slot: CATEGORIES.edu.slot },

  food,
  transportation: transport,
  // The green of Learning: Groceries already has the other green.
  vegetables: { icon: 'carrot', slot: CATEGORIES.edu.slot },
  // The red of Health.
  fruits: { icon: 'apple', slot: CATEGORIES.health.slot },
  // The ochre of Bills: a utility is a bill.
  utilities: { icon: 'zap', slot: CATEGORIES.bills.slot },
  // The purple 72-Categories-manage draws Personal care on.
  'personal care': { icon: 'bath', slot: CATEGORIES.shop.slot },
}

/** The built-in look of a known name, or null for a name the app does not know. */
export function builtInLook(name: string): BuiltInLook | null {
  return BUILT_IN_LOOKS[normalizeCategoryName(name)] ?? null
}

// Shown with the neutral look, never a colour slot: the catch-all category, and the word the lists
// show for an expense with no category.
const NEUTRAL_NAMES = new Set(['other', 'uncategorized', 'uncategorised'])

/** True for Other (and Uncategorized): a category drawn in the neutral look. */
export function isNeutralCategoryName(name: string): boolean {
  return NEUTRAL_NAMES.has(normalizeCategoryName(name))
}
