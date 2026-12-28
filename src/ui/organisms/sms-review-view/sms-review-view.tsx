import { useAnnounceTopCard } from '@/hooks/use-announce-top-card'
import { useTapPause } from '@/hooks/use-tap-pause'
import type { MoreSpendsOffer, ReviewSpend, SameExpenseChoice, SameExpenseQuestion } from '@/types/review-spend'
import { Button } from '@/ui/atoms/button/button'
import { Icon } from '@/ui/atoms/icon/icon'
import { Segmented, type SegmentedOption } from '@/ui/atoms/segmented/segmented'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { Banner } from '@/ui/molecules/banner/banner'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { MoreSpendsCard, moreSpendsActions } from '@/ui/molecules/more-spends-card/more-spends-card'
import { REVIEW_CARD_HEIGHT } from '@/ui/molecules/review-card/review-card.styles'
import { ReviewListCard } from '@/ui/molecules/review-list-card/review-list-card'
import { RecategoriseSheet } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import {
  ReviewDeck,
  ReviewDeckActions,
  type ReviewDeckActionsProps,
  type ReviewDeckProps,
} from '@/ui/organisms/review-deck/review-deck'
import { SameExpenseSheet } from '@/ui/organisms/same-expense-sheet/same-expense-sheet'
import { SEARCH_KEYBOARD_ROOM } from '@/ui/molecules/category-search/category-search'
import type { SwipeCardHandle } from '@/ui/molecules/swipe-card/swipe-card'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { formatCount } from '@/utils/expense/more-spends-text'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { FlashList } from '@shopify/flash-list'
import {
  Braces,
  CircleAlert,
  CircleCheck,
  GalleryVerticalEnd,
  Menu,
  MessageSquareOff,
  MessageSquareText,
  RotateCcw,
  RotateCw,
} from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller'
import { CLEAR_ICON_SIZE, styles } from './sms-review-view.styles'

export type ReviewMode = 'cards' | 'list'

export interface SmsReviewViewProps
  extends Omit<ReviewDeckProps, 'spends' | 'ref'>, Omit<ReviewDeckActionsProps, 'offers' | 'card' | 'isAsking'> {
  /** The queue, newest first. Undefined while it loads. */
  spends?: ReviewSpend[]
  mode: ReviewMode
  onMode: (mode: ReviewMode) => void
  /** How many message formats need review. Once nothing is left here, a banner leads to them. */
  formatsToReview?: number
  onOpenFormats: () => void
  /** There is an Add or a Skip to take back. */
  canUndo?: boolean
  /** That Add or Skip, with what TalkBack hears of it before the card that comes next. */
  done?: { told?: string } | null
  onUndo: () => void
  /** The spend the user is adding may be recorded already: the sheet asks. Null while there is nothing to ask. */
  question?: SameExpenseQuestion | null
  onAnswerQuestion: (choice: SameExpenseChoice) => void
  /** Closes the sheet: the spend is not added. */
  onCloseQuestion: () => void
  /** The queue could not be read. */
  failed?: boolean
  /** What the last scan did without asking, to look at again: spends it added, payments that were in Rose already. */
  added?: { count: number; total: number; alreadyInRose?: number }
  onOpenAdded: () => void
  /** How many skipped spends there are, to bring back. The link to them hides when there are none. */
  skipped?: number
  onOpenSkipped: () => void
  /** A scan has run: with nothing to review, that is the news. Without one, the screen offers to scan. */
  scanned?: boolean
  onScan: () => void
  /** The phone's messages could not be read. What waits can be reviewed first: it shows once nothing is left. */
  inboxFailed?: boolean
  onRetry: () => void
  /** Rose has no SMS access: what it read before can still be reviewed. */
  smsOff?: boolean
  onAllowSms: () => void
  onBack: () => void
  /** "Back to home", once nothing is left. */
  onHome: () => void
}

const MODES: SegmentedOption<ReviewMode>[] = [
  { value: 'cards', icon: GalleryVerticalEnd, accessibilityLabel: 'Card view' },
  { value: 'list', icon: Menu, accessibilityLabel: 'List view' },
]

const QUEUE_CLEAR = { title: 'Queue clear', text: 'Nothing left to review.' }
const NOTHING_NEW = { title: 'Nothing new', text: 'Rose found no new spends in your messages.' }
const LOAD_ERROR = 'Something went wrong'

/** The spends Rose read from messages, to add or skip: as a stack of cards (13) or a list (14), until none is left (15). */
export function SmsReviewView(props: SmsReviewViewProps) {
  const { spends, mode, onMode, canUndo = false, failed = false, inboxFailed = false, smsOff = false, onBack } = props
  const { scanned = false, offers } = props
  const card = useRef<SwipeCardHandle>(null)
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null)
  const offer = offers?.[0]
  const topCard = offer ? `offer-${offer.id}` : spends?.[0]?.id
  // After the last card, Undo stays in reach.
  const isEnd = !failed && spends?.length === 0 && (canUndo || (scanned && !smsOff && !inboxFailed))
  const end = canUndo ? QUEUE_CLEAR : NOTHING_NEW
  useAnnounceTopCard({
    mode,
    spends,
    offer,
    end: isEnd ? (inboxFailed ? `0 left. ${LOAD_ERROR}` : `${end.title}. ${end.text}`) : undefined,
    done: props.done,
  })

  // The buttons stay in reach wherever the page is scrolled to, so the next card starts with its amount in view.
  useEffect(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), [topCard])

  function body() {
    if (failed) return <LoadError onRetry={props.onRetry} />
    if (!spends) return <Loading mode={mode} />
    if (spends.length === 0 && !isEnd) {
      return (
        <>
          {smsOff ? (
            <SmsOff onAllow={props.onAllowSms} />
          ) : inboxFailed ? (
            <LoadError onRetry={props.onRetry} />
          ) : (
            <NotScanned onScan={props.onScan} />
          )}
          <SkippedLink {...props} />
        </>
      )
    }
    if (spends.length > 0 && mode === 'list') {
      return (
        <ReviewList
          {...props}
          spends={spends}
        />
      )
    }
    return (
      <>
        <KeyboardAwareScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={spends.length > 0 ? styles.aboveActions : styles.content}
          // A field stays above the keyboard, with room under it for its close match, its line or the first results
          // of the search, and the buttons under it take the first tap.
          keyboardShouldPersistTaps='handled'
          bottomOffset={SEARCH_KEYBOARD_ROOM}
        >
          <Banners {...props} />
          {spends.length > 0 || canUndo ? (
            <View style={styles.count}>
              <Text
                testID='review-count'
                variant='meta'
                tone='muted'
                tabular
              >
                {`${spends.length} left`}
              </Text>
              <TextButton
                testID='review-undo'
                label='Undo'
                icon={RotateCcw}
                disabled={!canUndo}
                onPress={props.onUndo}
              />
            </View>
          ) : null}
          {spends.length > 0 ? (
            <ReviewDeck
              {...props}
              ref={card}
              spends={spends}
            />
          ) : inboxFailed ? (
            <LoadError onRetry={props.onRetry} />
          ) : (
            <>
              <Clear
                {...end}
                onHome={props.onHome}
              />
              <FormatsBanner {...props} />
            </>
          )}
          <SkippedLink {...props} />
          <ToastRoom />
        </KeyboardAwareScrollView>
        {spends.length > 0 ? (
          <ReviewDeckActions
            {...props}
            card={card}
            isAsking={!!props.question}
          />
        ) : null}
      </>
    )
  }

  return (
    <View style={styles.container}>
      <AppBar
        title='Review detected spends'
        onBack={onBack}
        right={
          <Segmented
            testID='review-mode'
            accessibilityLabel='View'
            options={MODES}
            value={mode}
            onChange={onMode}
          />
        }
      />
      {body()}
      <SameExpenseSheet
        question={props.question ?? null}
        onAnswer={props.onAnswerQuestion}
        onClose={props.onCloseQuestion}
      />
    </View>
  )
}

/** Last, and quiet: what the user skipped is for the rare time they skipped too much. */
function SkippedLink({ skipped = 0, onOpenSkipped }: Pick<SmsReviewViewProps, 'skipped' | 'onOpenSkipped'>) {
  if (skipped === 0) return null
  const count = formatCount(skipped)

  return (
    <TextButton
      testID='review-skipped'
      label={`Skipped · ${count}`}
      accessibilityLabel={`Skipped spends, ${count}`}
      tone='muted'
      onPress={onOpenSkipped}
      style={styles.skipped}
    />
  )
}

function Banners({ added, onOpenAdded, smsOff, onAllowSms }: SmsReviewViewProps) {
  if (!added && !smsOff) return null

  return (
    <View style={styles.banners}>
      {smsOff ? (
        <Banner
          testID='review-sms-banner'
          icon={MessageSquareOff}
          title='SMS access is off'
          text='New messages aren’t read until you allow it'
          actionLabel='Allow'
          onPress={onAllowSms}
        />
      ) : null}
      {added ? (
        <Banner
          testID='review-added'
          icon={CircleCheck}
          {...addedText(added)}
          onPress={onOpenAdded}
        />
      ) : null}
    </View>
  )
}

function addedText({ count, total, alreadyInRose = 0 }: NonNullable<SmsReviewViewProps['added']>) {
  const known = `${formatCount(alreadyInRose)} already in Rose`
  if (count === 0) {
    const put = alreadyInRose === 1 ? 'the message with the expense' : 'the messages with the expenses'
    return { title: known, text: `Rose put ${put}. Check or undo.` }
  }
  const totalText = `${formatCurrency(total, !Number.isInteger(total))} in total`
  return {
    title: `Rose added ${formatCount(count)} by itself`,
    text: `${alreadyInRose > 0 ? `${totalText} · ${known}` : totalText}. Check or undo.`,
  }
}

/** A next step for when the review is done: over the cards it took the room of the spend, and there was no time for it. */
function FormatsBanner({
  formatsToReview = 0,
  onOpenFormats,
}: Pick<SmsReviewViewProps, 'formatsToReview' | 'onOpenFormats'>) {
  if (formatsToReview === 0) return null

  return (
    <Banner
      testID='review-formats'
      icon={Braces}
      title={`${formatCount(formatsToReview)} message ${formatsToReview === 1 ? 'format' : 'formats'} to review`}
      // Only a scan adds by itself, and only what is sure: "can".
      text='Rose can then add spends by itself when sure'
      onPress={onOpenFormats}
    />
  )
}

type ListItem = { spend: ReviewSpend; index: number } | { offer: MoreSpendsOffer }

/** The spends, with each offer where the spend was that the user added. */
function listItems(spends: ReviewSpend[], offers: MoreSpendsOffer[]): ListItem[] {
  const items: ListItem[] = spends.map((spend, index) => ({ spend, index }))
  // From the end, so that one does not move the place of another.
  const fromLast = [...offers].sort((a, b) => b.position - a.position)
  for (const offer of fromLast) items.splice(offer.position, 0, { offer })
  return items
}

function ReviewList(props: SmsReviewViewProps & { spends: ReviewSpend[] }) {
  const { spends, now, categories, onSelectCategory, onCreateCategory, onAdd, onSkip } = props
  const { offers = [], onAddMore, onOneByOne } = props
  const { merchantLikeness, onAnswerMerchant } = props
  // The spend whose "Same as Swiggy?" was answered last. After Yes, "Change" is where Yes was.
  const [answered, setAnswered] = useState<ReviewSpend | null>(null)
  const likeness = answered && merchantLikeness?.(answered)
  const goneQuestion = answered && !likeness ? answered.id : null
  const isAnswerSettled = useTapPause(`${answered?.id} ${likeness?.confirmed}`)
  // When a spend or an offer goes, what is under it takes its place, and an offer comes where the spend was that the
  // user added. After No the question goes, and Skip and Add move up to it. The sheet that asks about a duplicate comes
  // and goes over the cards.
  const isSettled = useTapPause(
    props.question
      ? 'question'
      : `${spends.length} spends, offers ${offers.map(({ id }) => id).join()}, question gone ${goneQuestion}`
  )
  // By spend, not by row: the list gives a row to another spend when one goes, and when it scrolls.
  const [openMessages, setOpenMessages] = useState<ReadonlySet<number>>(new Set())
  const [picking, setPicking] = useState<ReviewSpend | null>(null)
  const [isPickerOpen, setIsPickerOpen] = useState(false)

  function toggleMessage(id: number) {
    setOpenMessages((open) => new Set(open.has(id) ? [...open].filter((other) => other !== id) : [...open, id]))
  }

  return (
    <>
      <FlashList
        testID='review-list'
        data={listItems(spends, offers)}
        keyExtractor={(item) => ('offer' in item ? `offer-${item.offer.id}` : String(item.spend.id))}
        getItemType={(item) => ('offer' in item ? 'offer' : 'spend')}
        renderItem={({ item }) =>
          'offer' in item ? (
            <MoreSpendsCard
              testID='review-more'
              offer={item.offer}
              now={now}
              actions={moreSpendsActions(
                item.offer,
                () => isSettled() && onOneByOne(item.offer),
                () => isSettled() && onAddMore(item.offer)
              )}
            />
          ) : (
            <ReviewListCard
              testID={`review-item-${item.index}`}
              spend={item.spend}
              now={now}
              isMessageOpen={openMessages.has(item.spend.id)}
              onToggleMessage={() => toggleMessage(item.spend.id)}
              onPressCategory={() => {
                setPicking(item.spend)
                setIsPickerOpen(true)
              }}
              likeness={merchantLikeness?.(item.spend)}
              onAnswerMerchant={(answer) => {
                if (!isSettled() || !isAnswerSettled()) return
                setAnswered(item.spend)
                onAnswerMerchant(item.spend, answer)
              }}
              onSkip={() => isSettled() && onSkip(item.spend)}
              onAdd={() => isSettled() && onAdd(item.spend)}
            />
          )
        }
        extraData={now}
        // An offer, or a spend that Undo brings back, comes where the spend was: by default the list would scroll
        // past it.
        maintainVisibleContentPosition={{ disabled: true }}
        ItemSeparatorComponent={Gap}
        ListHeaderComponent={
          <View style={styles.listHead}>
            <Banners {...props} />
          </View>
        }
        ListFooterComponent={
          <>
            <SkippedLink {...props} />
            <ToastRoom />
          </>
        }
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      />
      <RecategoriseSheet
        visible={isPickerOpen}
        merchantName={picking?.merchant ?? ''}
        categories={categories}
        currentCategoryId={picking?.category.id ?? null}
        pastExpenseCount={null}
        onClose={() => setIsPickerOpen(false)}
        onMove={(categoryId) => picking && onSelectCategory(picking, categoryId)}
        onCreateCategory={onCreateCategory}
      />
    </>
  )
}

function Gap() {
  return <View style={styles.gap} />
}

function Clear({ title, text, onHome }: { title: string; text: string; onHome: () => void }) {
  return (
    <View
      testID='review-clear'
      style={styles.clear}
    >
      <Icon
        icon={CircleCheck}
        color='brandLink'
        size={CLEAR_ICON_SIZE}
      />
      <Text
        accessibilityRole='header'
        style={styles.clearTitle}
      >
        {title}
      </Text>
      <Text
        variant='meta'
        tone='subtle'
        style={styles.clearText}
      >
        {text}
      </Text>
      <Button
        testID='review-home'
        label='Back to home'
        onPress={onHome}
        style={styles.clearAction}
      />
    </View>
  )
}

function SmsOff({ onAllow }: { onAllow: () => void }) {
  return (
    <EmptyState
      testID='review-sms-off'
      icon={MessageSquareOff}
      title='SMS access is off'
      text='Rose finds your spends by reading your bank messages on this phone. Allow SMS access to review them here.'
      actionLabel='Allow SMS access'
      onAction={onAllow}
      style={styles.state}
    />
  )
}

/** Opened without a scan, from a link, or once SMS access was allowed in Android's settings: nothing was read yet. */
function NotScanned({ onScan }: { onScan: () => void }) {
  return (
    <EmptyState
      testID='review-not-scanned'
      icon={MessageSquareText}
      title='Scan your messages'
      text='Rose reads your bank messages on this phone, only when you ask.'
      actionLabel='Scan SMS'
      onAction={onScan}
      style={styles.state}
    />
  )
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      testID='review-error'
      icon={CircleAlert}
      title={LOAD_ERROR}
      text='Rose couldn’t get the messages to review. Your messages are safe on this phone. Try again, and if it keeps happening, restart the app.'
      actionLabel='Try again'
      actionIcon={RotateCw}
      onAction={onRetry}
      style={styles.state}
    />
  )
}

function Loading({ mode }: { mode: ReviewMode }) {
  const label = 'Reading your messages'
  const heights = mode === 'cards' ? [REVIEW_CARD_HEIGHT] : [169, 169, 169]

  return (
    <SkeletonGroup
      testID='review-loading'
      accessibilityLabel={label}
      style={styles.loading}
    >
      <Text
        variant='caption'
        tone='muted'
      >
        {`${label}…`}
      </Text>
      {heights.map((height, index) => (
        <SkeletonBlock
          key={index}
          height={height}
          radius='md'
        />
      ))}
    </SkeletonGroup>
  )
}
