import { PATTERN_STATUS } from '@/db/schema'
import { useChangeFormatStatus } from '@/hooks/use-change-format-status'
import { useLeaveScreen } from '@/hooks/use-leave-screen'
import { useMessageFormat } from '@/hooks/use-message-formats'
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus'
import { useToday } from '@/hooks/use-today'
import type { PatternStatus } from '@/db/schema'
import { FormatDerivedView } from '@/ui/organisms/format-derived-view/format-derived-view'
import { useLocalSearchParams, useRouter } from 'expo-router'

/** One message format that is in use or ignored, from its card in the list. */
export function FormatDerivedScreen() {
  const router = useRouter()
  const now = useToday()
  const id = Number(useLocalSearchParams<{ id: string }>().id)
  const { data, isLoadingError, refetch } = useMessageFormat(id)
  const change = useChangeFormatStatus()
  const leave = useLeaveScreen()
  useRefetchOnFocus(refetch)

  async function changeTo(status: PatternStatus, message: string) {
    if (data && (await change(data.format, status, message))) leave()
  }

  return (
    <FormatDerivedView
      format={data?.format}
      examples={data?.examples ?? 0}
      failed={isLoadingError || data === null}
      now={now}
      onBack={() => router.back()}
      onRetry={refetch}
      onRedo={() => router.push({ pathname: '/(shared)/pattern-review', params: { patternId: id } })}
      onStopUsing={() => changeTo(PATTERN_STATUS.Rejected, 'Format ignored')}
      onBringBack={() => changeTo(PATTERN_STATUS.NeedsReview, 'Format is back in Needs review')}
      // Rose approved it by itself: it waits for review again, and never approves itself again (#282).
      onAskAgain={() => changeTo(PATTERN_STATUS.NeedsReview, 'Format is back in Needs review')}
    />
  )
}
