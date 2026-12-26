import { getDrizzleDb } from '@/services/database/db'
import { loadKnownMerchants } from '@/services/transaction-ingest/known-merchants'
import { useQuery } from '@tanstack/react-query'

export const KNOWN_MERCHANTS_QUERY_KEY = ['known-merchants'] as const

/**
 * The merchants Rose knows, with their other names and categories, to look the names of new spends up in. Not kept once
 * the screen closes: a card never starts from the merchants as they were before an import or an edit.
 */
export function useKnownMerchants() {
  return useQuery({
    queryKey: KNOWN_MERCHANTS_QUERY_KEY,
    queryFn: () => loadKnownMerchants(getDrizzleDb()),
    staleTime: 0,
    gcTime: 0,
  })
}
