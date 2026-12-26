import { fetchReviewQueue } from '@/services/sms-parsing/review-queue'
import { useQuery } from '@tanstack/react-query'

export const SMS_TRANSACTIONS_QUERY_KEY = 'sms-transactions'

/** The spends that wait for review, from the messages stored already: only a scan reads new ones (useScanMessages). */
export function useSMSTransactions() {
  return useQuery({ queryKey: [SMS_TRANSACTIONS_QUERY_KEY], queryFn: () => fetchReviewQueue(), staleTime: 0 })
}
