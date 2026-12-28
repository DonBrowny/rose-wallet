import { getDrizzleDb } from '@/services/database/db'
import { fetchScanAdditions, fetchScanLinks } from '@/services/database/transactions-repository'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useQuery } from '@tanstack/react-query'
import { useMMKVNumber } from 'react-native-mmkv'

export const SCAN_ADDITIONS_QUERY_KEY = ['scan-additions'] as const

/**
 * What the last scan that did something without asking did, and when it started: the expenses it `added`, as they are
 * now, and the messages it `linked` to payments Rose already had. With all of it deleted or taken back there is none:
 * an earlier scan never takes its place.
 */
export function useScanAdditions() {
  const [scanAt] = useMMKVNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_AT, storage)
  const query = useQuery({
    queryKey: [...SCAN_ADDITIONS_QUERY_KEY, scanAt ?? null],
    queryFn: async () => {
      if (scanAt === undefined) return { added: [], linked: [] }
      const [added, linked] = await Promise.all([
        fetchScanAdditions(getDrizzleDb(), new Date(scanAt)),
        fetchScanLinks(getDrizzleDb(), new Date(scanAt)),
      ])
      return { added, linked }
    },
    staleTime: 0,
  })
  return { ...query, scanAt }
}
