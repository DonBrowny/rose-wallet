import { getDrizzleDb } from '@/services/database/db'
import { fetchScanAdditions } from '@/services/database/transactions-repository'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useQuery } from '@tanstack/react-query'
import { useMMKVNumber } from 'react-native-mmkv'

export const SCAN_ADDITIONS_QUERY_KEY = ['scan-additions'] as const

/**
 * What the last scan that added spends without asking added, as those expenses are now, and when it started. With all of
 * them deleted or taken back there are none: an earlier scan never takes its place.
 */
export function useScanAdditions() {
  const [scanAt] = useMMKVNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT, storage)
  const query = useQuery({
    queryKey: [...SCAN_ADDITIONS_QUERY_KEY, scanAt ?? null],
    queryFn: () => (scanAt === undefined ? [] : fetchScanAdditions(getDrizzleDb(), new Date(scanAt))),
    staleTime: 0,
  })
  return { ...query, scanAt }
}
