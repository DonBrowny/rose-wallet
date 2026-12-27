import { useGetAllCategories } from '@/hooks/use-categories'
import { useKnownMerchants } from '@/hooks/use-known-merchants'
import { usePickerCategories } from '@/hooks/use-picker-categories'
import { useBringBack, useSkippedSpends } from '@/hooks/use-skipped-spends'
import { useToday } from '@/hooks/use-today'
import { knownMerchant, toReviewSpend } from '@/screens/sms-review-screen/to-review-spend'
import type { ReviewSpend } from '@/types/review-spend'
import { SkippedSpendsView } from '@/ui/organisms/skipped-spends-view/skipped-spends-view'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { useRouter } from 'expo-router'
import { AccessibilityInfo } from 'react-native'

/** The spends the user skipped in the SMS review. */
export function SkippedSpendsScreen() {
  const router = useRouter()
  const now = useToday()
  const skipped = useSkippedSpends()
  const categoryList = useGetAllCategories()
  const categories = usePickerCategories()
  const merchants = useKnownMerchants()
  const bringBack = useBringBack()

  // As in the review: a row goes without the merchants Rose knows once reading them has failed.
  const isReady = skipped.data && categoryList.data && (merchants.data !== undefined || merchants.isFetchedAfterMount)

  async function bringBackSpend({ id, merchant, amount }: ReviewSpend) {
    if (!(await bringBack(id))) return
    // The row is gone, and TalkBack's focus with it.
    const what = `${merchant}, ${formatCurrency(amount, !Number.isInteger(amount))}`
    AccessibilityInfo.announceForAccessibility(`${what}, waits for review again`)
  }

  return (
    <SkippedSpendsView
      spends={
        isReady
          ? skipped.data.map((txn) => toReviewSpend(txn, { merchant: knownMerchant(txn, merchants.data), categories }))
          : undefined
      }
      now={now}
      failed={skipped.isLoadingError || categoryList.isLoadingError}
      onBringBack={bringBackSpend}
      onReview={() => router.dismissTo('/(shared)/add-expense')}
      onRetry={() => {
        if (skipped.isError) skipped.refetch()
        if (categoryList.isError) categoryList.refetch()
      }}
      onBack={() => router.back()}
    />
  )
}
