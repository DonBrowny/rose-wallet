import type { Category } from '@/db/schema'
import { CATEGORIES } from '@/theme/expense-tokens'
import {
  ONBOARDING_MAX_CATEGORIES,
  type OnboardingCategory,
} from '@/ui/organisms/onboarding-categories-view/onboarding-categories-view'
import { categoryLook } from '@/utils/category/category-look'
import { looksForNewCategories } from '@/utils/category/next-color-slot'

/** The design's ten, offered to a new user (decided on 21 Dec 2026), in the order 03 draws them. */
export const NEW_USER_CATEGORIES = Object.values(CATEGORIES).map((token) => token.label)

export interface OnboardingChoice {
  /** The categories offered, in the order shown. */
  offered: OnboardingCategory[]
  /** The names chosen at first. */
  selected: string[]
}

/**
 * What the categories step offers. A new user (no categories yet) gets the design's ten, the first four chosen, each
 * drawn with the look it gets when saved. An existing user keeps their own categories, with those on the Home strip
 * chosen (four at most). A repeated name is offered once.
 */
export function onboardingChoice(stored: Category[]): OnboardingChoice {
  if (stored.length === 0) {
    const looks = looksForNewCategories(NEW_USER_CATEGORIES, [])
    return {
      offered: NEW_USER_CATEGORIES.map((name, index) => ({
        name,
        look: categoryLook({ name, icon: looks[index].icon, colorSlot: looks[index].colorSlot }),
      })),
      selected: NEW_USER_CATEGORIES.slice(0, ONBOARDING_MAX_CATEGORIES),
    }
  }

  const seen = new Set<string>()
  const own = stored.filter((category) => !seen.has(category.name) && seen.add(category.name))
  return {
    offered: own.map((category) => ({ name: category.name, look: categoryLook(category) })),
    selected: own
      .filter((category) => category.isFavorite)
      .map((category) => category.name)
      .slice(0, ONBOARDING_MAX_CATEGORIES),
  }
}
