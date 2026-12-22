import type { Category } from '@/db/schema'
import { CATEGORIES } from '@/theme/expense-tokens'
import {
  ONBOARDING_MAX_CATEGORIES,
  type OnboardingCategory,
} from '@/ui/organisms/onboarding-categories-view/onboarding-categories-view'
import { categoryLook } from '@/utils/category/category-look'
import { sameCategoryName } from '@/utils/category/close-category-match'
import { looksForNewCategories, usedColorSlots } from '@/utils/category/next-color-slot'

/** The design's ten, offered to a new user (decided on 21 Dec 2026), in the order 03 draws them. */
export const NEW_USER_CATEGORIES = Object.values(CATEGORIES).map((token) => token.label)

export interface OnboardingChoice {
  /** The categories offered, in the order shown. */
  offered: OnboardingCategory[]
  /** The names chosen at first. */
  selected: string[]
}

/** Names not stored yet, each drawn with the look it gets when saved after `usedSlots`, in this order. */
function unsaved(names: string[], usedSlots: number[]): OnboardingCategory[] {
  const looks = looksForNewCategories(names, usedSlots)
  return names.map((name, index) => ({
    name,
    look: categoryLook({ name, icon: looks[index].icon, colorSlot: looks[index].colorSlot }),
  }))
}

/**
 * What the categories step offers. A new user (no categories yet) gets the design's ten, the first four chosen, each
 * drawn with the look it gets when saved. An existing user keeps their own categories, with those on the Home strip
 * chosen (four at most). A repeated name is offered once. The names added with "Add your own" (#122) come last,
 * drawn as they will be saved; once saved, they are among the stored ones.
 */
export function onboardingChoice(stored: Category[], added: string[] = []): OnboardingChoice {
  if (stored.length === 0) {
    return {
      offered: unsaved([...NEW_USER_CATEGORIES, ...added], []),
      selected: NEW_USER_CATEGORIES.slice(0, ONBOARDING_MAX_CATEGORIES),
    }
  }

  const seen = new Set<string>()
  const own = stored.filter((category) => !seen.has(category.name) && seen.add(category.name))
  const notStored = added.filter((name) => !own.some((category) => sameCategoryName(category.name, name)))
  return {
    offered: [
      ...own.map((category) => ({ name: category.name, look: categoryLook(category) })),
      ...unsaved(notStored, usedColorSlots(own)),
    ],
    selected: own
      .filter((category) => category.isFavorite)
      .map((category) => category.name)
      .slice(0, ONBOARDING_MAX_CATEGORIES),
  }
}
