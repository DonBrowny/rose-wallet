import { scanMessages, type ScanResult } from '@/services/sms-parsing/scan-messages'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { create } from 'zustand'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { refreshQueries } from './refresh-queries'
import { invalidateFormatLists } from './use-message-formats'
import { SCAN_ADDITIONS_QUERY_KEY } from './use-scan-additions'
import { SMS_TRANSACTIONS_QUERY_KEY } from './use-sms-transactions'

interface ScanState {
  /** `idle`: no scan since the review was last closed. Then how it went; `failed` too when it could not be saved. */
  status: 'idle' | 'running' | ScanResult['inbox']
  /** The scan added spends without asking, or found payments Rose already had (useScanAdditions). */
  hasResult: boolean
}

const IDLE: ScanState = { status: 'idle', hasResult: false }

/** The scan outlives the screen that starts it: Home and All expenses do, and the review shows it. */
export const useScanStore = create<ScanState>(() => IDLE)

/** Forgets how the last scan went, unless it still runs. */
export function forgetScan(): void {
  if (useScanStore.getState().status !== 'running') useScanStore.setState(IDLE)
}

/** Scans the phone's messages. The status changes once what the review shows has been read again. */
export function useScanMessages(): () => Promise<void> {
  const queryClient = useQueryClient()

  return useCallback(async () => {
    if (useScanStore.getState().status === 'running') return
    useScanStore.setState({ status: 'running', hasResult: false })
    let result: ScanResult = { inbox: 'failed', hasResult: false }
    try {
      result = await scanMessages()
      if (result.hasResult) invalidateExpenseQueries(queryClient)
    } catch (error) {
      console.warn('The scan of the phone’s messages failed', error)
      // It may have added some before it failed.
      invalidateExpenseQueries(queryClient)
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [SMS_TRANSACTIONS_QUERY_KEY] }),
      // The scan says which one it is before it writes, so its result can be read for the first time too early.
      refreshQueries(queryClient, SCAN_ADDITIONS_QUERY_KEY),
    ])
    useScanStore.setState({ status: result.inbox, hasResult: result.hasResult })
    // The scan drafts message formats too (#281). Not waited for: the review does not wait for the lists of formats,
    // whose read decrypts the latest message of each.
    void invalidateFormatLists(queryClient)
  }, [queryClient])
}
