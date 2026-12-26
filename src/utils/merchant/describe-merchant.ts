import type { MerchantOverview } from '@/services/database/merchant-overviews-repository'
import { isNeutralCategoryName } from '@/utils/category/built-in-look'
import { UNCATEGORIZED_LOOK, type CategoryLook } from '@/utils/category/category-look'
import { SURE_SAME_MERCHANT } from '@/utils/expense/sure-category'

export interface CategoryLine {
  id: number
  name: string
  look: CategoryLook
}

export interface MerchantCategoryLine {
  /** "Food & dining", "3 categories", "Always ask". Undefined with no expenses and nothing chosen. */
  label?: string
  look: CategoryLook
}

/** The category of a merchant, in a few words: what the user chose for its new spends, else where its expenses are. */
export function merchantCategoryLine(
  { setting, categoryIds }: Pick<MerchantOverview, 'setting' | 'categoryIds'>,
  categories: readonly CategoryLine[]
): MerchantCategoryLine {
  if (setting === 'always-ask') return { label: 'Always ask', look: UNCATEGORIZED_LOOK }
  if (setting === 'automatic' && categoryIds.length !== 1) {
    return { label: categoryIds.length > 0 ? `${categoryIds.length} categories` : undefined, look: UNCATEGORIZED_LOOK }
  }
  const id = setting === 'automatic' ? categoryIds[0] : setting.categoryId
  const category = categories.find((candidate) => candidate.id === id)
  return { label: category?.name ?? 'Uncategorized', look: category?.look ?? UNCATEGORIZED_LOOK }
}

/** The category Rose has learned for all of a merchant's spends, or null while it may ask (sureCategory). */
export function learnedCategory(
  { count, categoryIds }: Pick<MerchantOverview, 'count' | 'categoryIds'>,
  categories: readonly CategoryLine[]
): string | null {
  if (count < SURE_SAME_MERCHANT || categoryIds.length !== 1) return null
  const name = categories.find(({ id }) => id === categoryIds[0])?.name
  return name && !isNeutralCategoryName(name) ? name : null
}
