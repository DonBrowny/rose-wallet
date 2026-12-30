import type { KeptReceipt, ReceiptPaper } from '@/types/receipt'
import { Button } from '@/ui/atoms/button/button'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { ReceiptThumb } from '@/ui/atoms/receipt-thumb/receipt-thumb'
import { SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { useToastFooter } from '@/ui/molecules/toast/toast-footer'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { ReceiptTable } from '@/ui/organisms/receipt-table/receipt-table'
import type { PagesInView, PaperPlace } from '@/utils/receipt/paper-place'
import {
  receiptPaperLabel,
  receiptPaperLine,
  receiptPreviewLabel,
  receiptTitle,
  removeReceiptQuestion,
} from '@/utils/receipt/receipt-words'
import { Share2, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { BIN_ICON_SIZE, styles } from './receipt-view.styles'

export interface ReceiptViewProps {
  /** All the receipts of the expense, in the order of its card. */
  receipts: KeptReceipt[]
  /** The id of the one on the table: one of `receipts`. */
  shownId: number
  /** That receipt itself. */
  paper: ReceiptPaper
  /** The expense's amount: the question of the bin names it. */
  amount: number
  onBack: () => void
  /** A small picture under the table: shows that receipt. */
  onShow: (id: number) => void
  /** Which pages of a PDF are on the table, from 0: draw those, and the next one. Called at the start and on a change. */
  onPagesInView?: (pages: PagesInView) => void
  /** Try again, after a file that could not be read. */
  onRetry: () => void
  /** The copy to share is being made: Share is off. */
  isPreparingShare?: boolean
  onShare: () => void
  /** The question of the bin is open. */
  confirmingRemove?: boolean
  /** The bin: asks before removing. */
  onRemove: () => void
  onCancelRemove: () => void
  onConfirmRemove: () => void
  /** Opens zoomed in at this place: for the gallery. */
  startPlace?: PaperPlace
}

/**
 * One receipt of an expense, opened (92 to 95): the paper on its table, what it is, the small pictures that switch
 * between the receipts, Share, and a bin that asks first.
 */
export function ReceiptView({
  receipts,
  shownId,
  paper,
  amount,
  onBack,
  onShow,
  onPagesInView,
  onRetry,
  isPreparingShare = false,
  onShare,
  confirmingRemove = false,
  onRemove,
  onCancelRemove,
  onConfirmRemove,
  startPlace,
}: ReceiptViewProps) {
  const keepToastsAbove = useToastFooter()
  // The page in view, and of which receipt: another one starts at its first page.
  const [inView, setInView] = useState({ id: shownId, page: 0 })
  const total = receipts.length
  const index = receipts.findIndex(({ id }) => id === shownId)
  const shown = receipts[index]
  // Removed a moment ago: the screen is about to close, or to show another one.
  if (!shown) return <View style={styles.container} />

  const { kind, addedAt } = shown
  const position = { index, total }
  const pageCount = paper.status === 'ready' ? paper.pages.length : 0
  const page = inView.id === shownId ? inView.page : 0

  function reportPages(pages: PagesInView) {
    setInView({ id: shownId, page: pages.current })
    onPagesInView?.(pages)
  }

  return (
    <View style={styles.container}>
      <AppBar
        title={receiptTitle(position)}
        onBack={onBack}
        right={
          <IconButton
            testID='receipt-remove'
            icon={Trash2}
            iconSize={BIN_ICON_SIZE}
            color='iconSubtle'
            accessibilityLabel='Remove this receipt'
            onPress={onRemove}
            style={styles.bin}
          />
        }
      />
      <View style={styles.table}>
        {paper.status === 'loading' ? (
          <SkeletonGroup
            testID='receipt-loading'
            accessibilityLabel='Loading the receipt'
            style={styles.loading}
          >
            {null}
          </SkeletonGroup>
        ) : paper.status === 'failed' ? (
          <View
            testID='receipt-failed'
            style={styles.failed}
          >
            <Text
              tone='muted'
              align='center'
              paragraph
            >
              Rose can’t show this receipt right now.
            </Text>
            <Button
              testID='receipt-retry'
              kind='secondary'
              label='Try again'
              onPress={onRetry}
              style={styles.retry}
            />
          </View>
        ) : (
          <ReceiptTable
            // Another receipt starts at its top, at its own size.
            key={shownId}
            testID='receipt'
            pages={paper.pages}
            accessibilityLabel={receiptPaperLabel(kind, position, pageCount, addedAt)}
            onPagesInView={reportPages}
            startPlace={startPlace}
          />
        )}
      </View>
      <View
        testID='receipt-foot'
        onLayout={keepToastsAbove}
        style={styles.foot}
      >
        <Text
          testID='receipt-what'
          variant='meta'
          tone='subtle'
        >
          {receiptPaperLine(kind, page, pageCount, addedAt)}
        </Text>
        {total > 1 ? (
          <View style={styles.strip}>
            {receipts.map((receipt, at) => {
              const isShown = receipt.id === shownId
              const label = receiptPreviewLabel(receipt.kind, { index: at, total })
              return (
                <Pressable
                  key={receipt.id}
                  testID={`receipt-strip-${receipt.id}`}
                  accessibilityRole='button'
                  accessibilityLabel={isShown ? `${label}, shown` : label}
                  onPress={() => {
                    if (!isShown) onShow(receipt.id)
                  }}
                  style={({ pressed }) => styles.choice(isShown, pressed)}
                >
                  <ReceiptThumb
                    kind={receipt.kind}
                    image={receipt.image}
                    size='strip'
                  />
                </Pressable>
              )
            })}
          </View>
        ) : null}
        <Text
          testID='receipt-kept'
          variant='caption'
          tone='muted'
          paragraph
        >
          {'Kept encrypted on this phone only.\nShare it to keep a copy.'}
        </Text>
        <Button
          testID='receipt-share'
          label={isPreparingShare ? 'Preparing…' : 'Share'}
          icon={Share2}
          fullWidth
          disabled={isPreparingShare || paper.status === 'failed'}
          onPress={onShare}
        />
      </View>
      <ConfirmDialog
        {...removeReceiptQuestion(amount)}
        testID='receipt-remove-dialog'
        visible={confirmingRemove}
        onClose={onCancelRemove}
        onConfirm={onConfirmRemove}
      />
    </View>
  )
}
