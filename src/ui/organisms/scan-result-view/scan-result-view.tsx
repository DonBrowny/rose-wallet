import type { Expense } from '@/types/expense'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { ScanAddedRow, toScanAddedSpend } from '@/ui/molecules/scan-added-row/scan-added-row'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { FlashList } from '@shopify/flash-list'
import { RotateCcw } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import { styles } from './scan-result-view.styles'

export interface ScanResultViewProps {
  /** What the scan added without asking, the newest first. At least one. */
  added: Expense[]
  /** How many spends wait for review. */
  waiting: number
  now: Date
  onOpenExpense: (id: number) => void
  onMoveToReview: (id: number) => void
  /** Takes all of them back into the review. */
  onUndo: () => void
  onReview: () => void
  /** Nothing waits: leaves the screen. */
  onDone: () => void
  onBack: () => void
}

function count(value: number): string {
  return value.toLocaleString('en-IN')
}

function needYou(waiting: number): string | null {
  if (waiting === 0) return null
  return `${count(waiting)} ${waiting === 1 ? 'needs' : 'need'} you`
}

/** What a scan added because Rose was sure, to check before the rest is reviewed: "Added 9 · 3 need you". */
export function ScanResultView({
  added,
  waiting,
  now,
  onOpenExpense,
  onMoveToReview,
  onUndo,
  onReview,
  onDone,
  onBack,
}: ScanResultViewProps) {
  const [isConfirming, setIsConfirming] = useState(false)
  const total = Math.round(added.reduce((sum, { amount }) => sum + amount, 0) * 100) / 100
  const totalText = `${formatCurrency(total, !Number.isInteger(total))} in total`
  const title = [`Added ${count(added.length)}`, needYou(waiting)].filter(Boolean).join(' · ')
  const spoken = [`Added ${count(added.length)}, ${totalText}`, needYou(waiting)].filter(Boolean).join('. ')

  // When the scan ends, and again each time one is moved to review.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(spoken)
  }, [spoken])

  return (
    <View style={styles.container}>
      <AppBar
        title='Review detected spends'
        onBack={onBack}
      />
      <FlashList
        testID='scan-result'
        data={added}
        keyExtractor={({ id }) => String(id)}
        renderItem={({ item, index }) => (
          <ScanAddedRow
            testID={`scan-added-${index}`}
            spend={toScanAddedSpend(item)}
            now={now}
            onPress={() => onOpenExpense(item.id)}
            action='move'
            onAction={() => onMoveToReview(item.id)}
          />
        )}
        extraData={now}
        ListHeaderComponent={
          <>
            <Text
              testID='scan-result-title'
              variant='headingMd'
              accessibilityRole='header'
            >
              {title}
            </Text>
            <View style={styles.total}>
              <Text
                testID='scan-result-total'
                variant='caption'
                tone='muted'
                tabular
                style={styles.totalText}
              >
                {totalText}
              </Text>
              <TextButton
                testID='scan-result-undo'
                label={added.length === 1 ? 'Undo' : 'Undo all'}
                icon={RotateCcw}
                onPress={added.length === 1 ? onUndo : () => setIsConfirming(true)}
              />
            </View>
          </>
        }
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />
      <FooterActionBar
        primary={
          waiting > 0
            ? { testID: 'scan-result-review', label: `Review ${count(waiting)}`, onPress: onReview }
            : { testID: 'scan-result-done', label: 'Done', onPress: onDone }
        }
      />
      <ConfirmDialog
        testID='scan-result-undo-dialog'
        visible={isConfirming}
        onClose={() => setIsConfirming(false)}
        onConfirm={() => {
          setIsConfirming(false)
          onUndo()
        }}
        title={`Undo all ${count(added.length)}?`}
        message='They come off your totals and wait for you in the review. Rose won’t add them by itself again.'
        confirmLabel='Undo all'
        icon={RotateCcw}
      />
    </View>
  )
}
