import { fetchMessageFormat, fetchMessageFormats } from '@/services/database/message-formats-repository'
import { getPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { useQuery, type QueryClient } from '@tanstack/react-query'
import { GETTING_STARTED_PATTERNS_QUERY_KEY } from './use-getting-started'
import { SKIPPED_SPENDS_QUERY_KEY } from './use-skipped-spends'
import { SMS_TRANSACTIONS_QUERY_KEY } from './use-sms-transactions'

const MESSAGE_FORMATS_QUERY_KEY = 'message-formats'

/** Every message format, read again each time a screen that shows them opens. */
export function useMessageFormats() {
  return useQuery({ queryKey: [MESSAGE_FORMATS_QUERY_KEY], queryFn: fetchMessageFormats, staleTime: 0 })
}

/** One message format, with how many messages the user tagged for it; null when it does not exist. */
export function useMessageFormat(id: number) {
  return useQuery({
    queryKey: [MESSAGE_FORMATS_QUERY_KEY, id],
    queryFn: async () => {
      const format = await fetchMessageFormat(id)
      return format && { format, examples: getPatternSamplesByName(format.name).length }
    },
    staleTime: 0,
  })
}

/** Read again everything that depends on the formats: their lists, the messages to review, getting started. */
export async function invalidateFormatQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all(
    [
      MESSAGE_FORMATS_QUERY_KEY,
      SMS_TRANSACTIONS_QUERY_KEY,
      SKIPPED_SPENDS_QUERY_KEY,
      GETTING_STARTED_PATTERNS_QUERY_KEY,
    ].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
  )
}
