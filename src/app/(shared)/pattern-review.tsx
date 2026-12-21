import { Text } from '@/components/ui/text/text'
import { PATTERN_STATUS } from '@/db/schema'
import { useChangeFormatStatus } from '@/hooks/use-change-format-status'
import { useReviewFormat } from '@/hooks/use-review-format'
import { PatternReviewScreen } from '@/screens/pattern-review/pattern-review-screen'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { View } from 'react-native'

export default function PatternReviewRoute() {
  const router = useRouter()
  const id = Number(useLocalSearchParams<{ patternId?: string }>().patternId)
  const { format, isLoading, failed } = useReviewFormat(id)
  const change = useChangeFormatStatus()

  if (isLoading) {
    return (
      <View>
        <Text> Loading... </Text>
      </View>
    )
  }

  if (failed || !format) {
    return (
      <View>
        <Text> No message format found </Text>
      </View>
    )
  }

  async function ignore() {
    if (format && (await change(format, PATTERN_STATUS.Rejected, 'Format ignored'))) router.back()
  }

  return <PatternReviewScreen onNotExpense={format.status === PATTERN_STATUS.NeedsReview ? ignore : undefined} />
}
