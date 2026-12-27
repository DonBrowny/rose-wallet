import type { ReviewSpend } from '@/types/review-spend'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { ScanAddedRow } from '@/ui/molecules/scan-added-row/scan-added-row'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { FlashList } from '@shopify/flash-list'
import { CircleAlert, CircleCheck, RotateCw } from 'lucide-react-native'
import { View } from 'react-native'
import { styles } from './skipped-spends-view.styles'

export interface SkippedSpendsViewProps {
  /** The newest first. Undefined while they load. */
  spends?: ReviewSpend[]
  now: Date
  /** They could not be read. */
  failed?: boolean
  onBringBack: (spend: ReviewSpend) => void
  /** Back to the review, once there is nothing here. */
  onReview: () => void
  onRetry: () => void
  onBack: () => void
}

/** The spends the user skipped in the review, each with "Bring back", which has it wait there again. */
export function SkippedSpendsView({
  spends,
  now,
  failed = false,
  onBringBack,
  onReview,
  onRetry,
  onBack,
}: SkippedSpendsViewProps) {
  return (
    <View style={styles.container}>
      <AppBar
        title='Skipped spends'
        onBack={onBack}
      />
      {spends?.length ? (
        <FlashList
          testID='skipped-list'
          data={spends}
          keyExtractor={({ id }) => String(id)}
          renderItem={({ item, index }) => (
            <ScanAddedRow
              testID={`skipped-${index}`}
              spend={item}
              now={now}
              action='bring-back'
              onAction={() => onBringBack(item)}
            />
          )}
          extraData={now}
          ListFooterComponent={ToastRoom}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        />
      ) : spends ? (
        <EmptyState
          testID='skipped-empty'
          icon={CircleCheck}
          title='Nothing skipped'
          actionLabel='Back to review'
          onAction={onReview}
          style={styles.state}
        />
      ) : failed ? (
        <EmptyState
          testID='skipped-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t get the spends you skipped. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : (
        <SkeletonGroup
          testID='skipped-loading'
          accessibilityLabel='Loading skipped spends'
          style={styles.loading}
        >
          {[0, 1, 2].map((key) => (
            <SkeletonBlock
              key={key}
              height={64}
              radius='md'
            />
          ))}
        </SkeletonGroup>
      )}
    </View>
  )
}
