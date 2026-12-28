import { getDrizzleDb } from '@/services/database/db'
import { takeBackScanned } from '@/services/database/transactions-repository'
import { removeScreenshotsOfGone } from '@/services/screenshots/clean-up-screenshots'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { SCAN_ADDITIONS_QUERY_KEY } from './use-scan-additions'
import { SMS_TRANSACTIONS_QUERY_KEY } from './use-sms-transactions'

/**
 * Takes expenses a scan added out of the ledger and back into the review, and with them the messages it linked to
 * expenses Rose already had. Resolves to whether it was done; one that
 * fails says so in a toast, and one called while another runs does nothing.
 */
export function useTakeBackScanned(): (ids: number[], linkedSmsIds?: number[]) => Promise<boolean> {
  const queryClient = useQueryClient()
  const isBusy = useRef(false)

  return async (ids, linkedSmsIds) => {
    if (isBusy.current) return false
    isBusy.current = true
    try {
      await takeBackScanned(getDrizzleDb(), ids, linkedSmsIds)
      await removeScreenshotsOfGone(getDrizzleDb())
      return true
    } catch (error) {
      console.warn('Taking back what a scan added failed', error)
      showToast({
        message: ids.length === 1 && !linkedSmsIds?.length ? 'Couldn’t move it to review' : 'Couldn’t undo',
        tone: 'warning',
      })
      return false
    } finally {
      // Also after a failure: it may have stopped halfway.
      invalidateExpenseQueries(queryClient)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [SMS_TRANSACTIONS_QUERY_KEY] }),
        queryClient.invalidateQueries({ queryKey: SCAN_ADDITIONS_QUERY_KEY }),
      ])
      isBusy.current = false
    }
  }
}
