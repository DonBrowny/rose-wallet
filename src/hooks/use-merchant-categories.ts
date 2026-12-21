import { getDrizzleDb } from '@/services/database/db'
import { getCategoryIdsByMerchantName } from '@/services/database/merchant-category-groups-repository'
import { useQuery } from '@tanstack/react-query'

export const MERCHANT_CATEGORIES_QUERY_KEY = ['merchant-categories'] as const

/** The category id Rose files each merchant under, by the merchant's name. */
export function useMerchantCategories() {
  return useQuery({
    queryKey: MERCHANT_CATEGORIES_QUERY_KEY,
    queryFn: () => getCategoryIdsByMerchantName(getDrizzleDb()),
    staleTime: 0,
  })
}
