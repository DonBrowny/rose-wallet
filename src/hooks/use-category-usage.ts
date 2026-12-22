import { getCategoryUsage, type CategoryUsage } from '@/services/database/category-edits-repository'
import { useQuery } from '@tanstack/react-query'

export const CATEGORY_USAGE_QUERY_KEY = ['category-usage'] as const

/** How many expenses each category has, their total, all time, and when one was last used (71, 72, 73). */
export function useCategoryUsage() {
  return useQuery<CategoryUsage[]>({
    queryKey: CATEGORY_USAGE_QUERY_KEY,
    queryFn: getCategoryUsage,
  })
}
