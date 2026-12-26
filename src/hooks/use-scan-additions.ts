import { getDrizzleDb } from '@/services/database/db'
import { fetchLastScanAdditions } from '@/services/database/transactions-repository'
import { useQuery } from '@tanstack/react-query'

export const SCAN_ADDITIONS_QUERY_KEY = ['scan-additions'] as const

/** What the last scan that added spends without asking added, as those expenses are now; null when none is left. */
export function useScanAdditions() {
  return useQuery({
    queryKey: SCAN_ADDITIONS_QUERY_KEY,
    queryFn: () => fetchLastScanAdditions(getDrizzleDb()),
    staleTime: 0,
  })
}
