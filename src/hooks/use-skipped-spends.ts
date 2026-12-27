import { getDrizzleDb } from '@/services/database/db'
import { returnSmsToReview } from '@/services/database/sms-messages-repository'
import { fetchSkippedSpends } from '@/services/sms-parsing/review-queue'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { SMS_TRANSACTIONS_QUERY_KEY } from './use-sms-transactions'

export const SKIPPED_SPENDS_QUERY_KEY = 'skipped-spends'

/** The spends the user skipped in the review, newest first. */
export function useSkippedSpends() {
  return useQuery({ queryKey: [SKIPPED_SPENDS_QUERY_KEY], queryFn: fetchSkippedSpends, staleTime: 0 })
}

/**
 * Puts a skipped spend back into the review, for the user to decide: no scan adds it by itself. Resolves to whether
 * it was done; one that fails says so in a toast, and one called while another runs does nothing.
 */
export function useBringBack(): (smsId: number) => Promise<boolean> {
  const queryClient = useQueryClient()
  const isBusy = useRef(false)

  return async (smsId) => {
    if (isBusy.current) return false
    isBusy.current = true
    try {
      await returnSmsToReview(getDrizzleDb(), [smsId])
      await Promise.all(
        [SKIPPED_SPENDS_QUERY_KEY, SMS_TRANSACTIONS_QUERY_KEY].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] })
        )
      )
      return true
    } catch (error) {
      console.warn('Bringing back a skipped spend failed', error)
      showToast({ message: 'Couldn’t bring it back', tone: 'warning' })
      return false
    } finally {
      isBusy.current = false
    }
  }
}
