import type { Expense } from '@/types/expense'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { FooterActionBar } from '@/ui/molecules/footer-action-bar/footer-action-bar'
import { FormatsBanner } from '@/ui/molecules/formats-banner/formats-banner'
import { InfoNote } from '@/ui/molecules/info-note/info-note'
import { ScanAddedRow, toScanAddedSpend } from '@/ui/molecules/scan-added-row/scan-added-row'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { receiptsDeletedToo } from '@/utils/receipt/receipt-words'
import { FlashList } from '@shopify/flash-list'
import { Info, RotateCcw } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import { styles } from './scan-result-view.styles'

export interface ScanResultViewProps {
  /** What the scan added without asking, the newest first. */
  added: Expense[]
  /**
   * How many payments the scan found in Rose already, and linked their messages to. At least one, or something added.
   */
  alreadyInRose?: number
  /**
   * How many receipts each added expense has or is about to have, by its id. One that has any is taken back only after
   * a question that says they are deleted.
   */
  receiptCounts?: ReadonlyMap<number, number>
  /** How many spends wait for review. */
  waiting: number
  /**
   * After a late scan, a line says that reminders exist (119): the words of the count from scanAgo() ("12 days ago"),
   * and what its link does. Left out, there is no line.
   */
  remindersOffer?: { ago: string; onTurnOn: () => void }
  /**
   * Formats in use that no longer read their newest messages, and formats to review (#283). The banner that leads to
   * Message formats shows under the total only when some are to teach again: the end of the review has it in any case.
   */
  formats?: { toReview: number; toTeach: number; onOpen: () => void }
  now: Date
  onOpenExpense: (id: number) => void
  onMoveToReview: (id: number) => void
  /** Takes all of it back: every message waits for review. */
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

const ONE_GOES_BACK = 'It comes off your totals and waits for you in the review. Rose won’t add it by itself again.'

/** What Undo does, when the scan found payments in Rose already. */
function undoMessage(added: number): string {
  return added > 0
    ? 'What Rose added comes off your totals, and the expenses you had stay. All their messages wait for you in the review. Rose won’t add or link them by itself again.'
    : 'The expenses stay. Their messages wait for you in the review, and Rose won’t link them by itself again.'
}

/** What is asked about before it is taken back: all of it, or one expense by its id, with Move to review. */
type Asked = 'all' | number

/**
 * What a scan did because Rose was sure, to check before the rest is reviewed: "Added 9 · 3 need you", and how many
 * payments were in Rose already. When that is all it did, "2 already in Rose · 3 need you".
 */
export function ScanResultView({
  added,
  alreadyInRose = 0,
  receiptCounts,
  waiting,
  remindersOffer,
  formats,
  now,
  onOpenExpense,
  onMoveToReview,
  onUndo,
  onReview,
  onDone,
  onBack,
}: ScanResultViewProps) {
  const [asked, setAsked] = useState<Asked | null>(null)
  const total = Math.round(added.reduce((sum, { amount }) => sum + amount, 0) * 100) / 100
  const totalText = `${formatCurrency(total, !Number.isInteger(total))} in total`
  const known = alreadyInRose > 0 && `${count(alreadyInRose)} already in Rose`
  const hasAdded = added.length > 0
  const title = [hasAdded ? `Added ${count(added.length)}` : known, needYou(waiting)].filter(Boolean).join(' · ')
  const detail = hasAdded
    ? [totalText, known].filter(Boolean).join(' · ')
    : alreadyInRose === 1
      ? 'Rose put the message with the expense. It still counts once.'
      : 'Rose put the messages with the expenses. Each still counts once.'
  const spoken = [hasAdded && `Added ${count(added.length)}, ${totalText}`, known, needYou(waiting)]
    .filter(Boolean)
    .join('. ')
  const undoable = added.length + alreadyInRose
  const receiptsOf = (ids: number[]) => ids.reduce((sum, id) => sum + (receiptCounts?.get(id) ?? 0), 0)
  const allReceipts = receiptsOf(added.map(({ id }) => id))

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
            onAction={() => (receiptsOf([item.id]) > 0 ? setAsked(item.id) : onMoveToReview(item.id))}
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
                {detail}
              </Text>
              <TextButton
                testID='scan-result-undo'
                label={undoable === 1 ? 'Undo' : 'Undo all'}
                icon={RotateCcw}
                onPress={undoable === 1 && allReceipts === 0 ? onUndo : () => setAsked('all')}
              />
            </View>
            {formats && formats.toTeach > 0 ? (
              <FormatsBanner
                testID='scan-result-formats'
                toReview={formats.toReview}
                toTeach={formats.toTeach}
                onPress={formats.onOpen}
                style={styles.offer}
              />
            ) : null}
            {remindersOffer ? (
              <InfoNote
                testID='scan-result-reminders'
                icon={Info}
                text={`Your scan before this one was ${remindersOffer.ago}. Rose can remind you sooner.`}
                linkLabel='Turn on reminders'
                onLinkPress={remindersOffer.onTurnOn}
                style={styles.offer}
              />
            ) : null}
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
        visible={asked === 'all'}
        onClose={() => setAsked(null)}
        onConfirm={() => {
          setAsked(null)
          onUndo()
        }}
        title={undoable === 1 ? 'Undo this expense?' : `Undo all ${count(undoable)}?`}
        message={
          (undoable === 1
            ? ONE_GOES_BACK
            : known
              ? undoMessage(added.length)
              : 'They come off your totals and wait for you in the review. Rose won’t add them by itself again.') +
          receiptsDeletedToo(allReceipts, undoable === 1 ? 'it' : known ? 'what Rose added' : 'them')
        }
        confirmLabel={undoable === 1 ? 'Undo' : 'Undo all'}
        destructive={allReceipts > 0}
        icon={RotateCcw}
      />
      <ConfirmDialog
        testID='scan-result-move-dialog'
        visible={typeof asked === 'number'}
        onClose={() => setAsked(null)}
        onConfirm={() => {
          setAsked(null)
          if (typeof asked === 'number') onMoveToReview(asked)
        }}
        title='Move it to review?'
        message={ONE_GOES_BACK + receiptsDeletedToo(typeof asked === 'number' ? receiptsOf([asked]) : 0, 'it')}
        confirmLabel='Move to review'
        destructive
        icon={RotateCcw}
      />
    </View>
  )
}
