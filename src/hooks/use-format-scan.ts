import { PatternDiscoveryService } from '@/services/sms-parsing/pattern-discovery-service'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { useMMKVNumber } from 'react-native-mmkv'
import { invalidateFormatQueries } from './use-message-formats'

export type FormatScanState = 'idle' | 'running' | 'done' | 'failed'

/** The scan for message formats: its state since the screen opened, and the time of the last one that worked. */
export function useFormatScan() {
  const queryClient = useQueryClient()
  const [state, setState] = useState<FormatScanState>('idle')
  const [lastScannedAt] = useMMKVNumber(MMKV_KEYS.PATTERNS.LAST_SCANNED_AT, storage)

  /** Resolves to whether it worked, once the formats it found are loaded. */
  const scan = useCallback(async (): Promise<boolean> => {
    setState('running')
    try {
      await PatternDiscoveryService.scan()
      await invalidateFormatQueries(queryClient)
      setState('done')
      return true
    } catch (error) {
      console.warn('The scan for message formats failed', error)
      setState('failed')
      return false
    }
  }, [queryClient])

  return { state, lastScannedAt, scan }
}
