import { getDrizzleDb } from '@/services/database/db'
import { fetchMerchantOverviews } from '@/services/database/merchant-overviews-repository'
import { useQuery } from '@tanstack/react-query'

export const MERCHANTS_QUERY_KEY = ['merchants'] as const

/** Every merchant, for Settings › Merchants (fetchMerchantOverviews). Read again each time a screen shows them. */
export function useMerchants() {
  return useQuery({
    queryKey: MERCHANTS_QUERY_KEY,
    queryFn: () => fetchMerchantOverviews(getDrizzleDb()),
    staleTime: 0,
  })
}
