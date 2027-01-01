import { PATTERN_STATUS } from '@/db/schema'
import { useGetAllCategories } from '@/hooks/use-categories'
import { useCategoryUsage } from '@/hooks/use-category-usage'
import { useReceiptsToLose } from '@/hooks/use-expense-receipts'
import { useKnownMerchants } from '@/hooks/use-known-merchants'
import { useMessageFormats } from '@/hooks/use-message-formats'
import { useCreatePickerCategory, usePickerCategories } from '@/hooks/use-picker-categories'
import { NOT_NEW, useReviewActions, type AddOutcome, type MoreOffer } from '@/hooks/use-review-actions'
import { NO_ADDITIONS, useScanAdditions } from '@/hooks/use-scan-additions'
import { useRemindersOffer } from '@/hooks/use-reminders-offer'
import { forgetScan, useScanMessages, useScanStore } from '@/hooks/use-scan-messages'
import { useSmsAccess } from '@/hooks/use-sms-access'
import { useSkippedSpends } from '@/hooks/use-skipped-spends'
import { useSMSTransactions } from '@/hooks/use-sms-transactions'
import { useTakeBackScanned } from '@/hooks/use-take-back-scanned'
import { useToday } from '@/hooks/use-today'
import type { QueuedSpend } from '@/services/sms-parsing/review-queue'
import type {
  MerchantAnswer,
  MerchantLikeness,
  MoreSpendsOffer,
  ReviewSpend,
  SameExpenseChoice,
  SameExpenseQuestion,
} from '@/types/review-spend'
import { hideToast, showToast } from '@/ui/molecules/toast/toast-host'
import { ScanResultView } from '@/ui/organisms/scan-result-view/scan-result-view'
import { SmsReviewView, type ReviewMode } from '@/ui/organisms/sms-review-view/sms-review-view'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import type { UseQueryResult } from '@tanstack/react-query'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler } from 'react-native'
import { knownMerchant, toReviewSpend } from './to-review-spend'

/** How long the review leads back to what the last scan added. */
const ADDED_OFFERED_FOR = 24 * 60 * 60 * 1000

/** What a scan did by itself, then the review of the rest. */
type Step = 'result' | 'review'

/**
 * There is a result, or this screen's first read has ended without one. Not isError: a query with no result is pending
 * again each time it is tried, and that would hide the cards.
 */
function hasDataOrFailed({ data, isFetchedAfterMount }: Pick<UseQueryResult, 'data' | 'isFetchedAfterMount'>): boolean {
  return data !== undefined || isFetchedAfterMount
}

/** The spends found in messages, to add to the ledger or skip. */
export function SmsReviewScreen() {
  const router = useRouter()
  const now = useToday()
  const { granted, check, allow } = useSmsAccess(now)
  const { data: queue, isLoadingError, refetch } = useSMSTransactions()
  const { status, hasResult } = useScanStore()
  const scan = useScanMessages()
  const additions = useScanAdditions()
  const { data: skipped = [] } = useSkippedSpends()
  const takeBack = useTakeBackScanned()
  // The steps opened here, the last one in view. With none, the screen shows how the scan went: the result when it did
  // something by itself, else the review.
  const [steps, setSteps] = useState<Step[]>([])
  const { data: formats } = useMessageFormats()
  const merchants = useKnownMerchants()
  const categoryList = useGetAllCategories()
  const usage = useCategoryUsage()
  const categories = usePickerCategories()
  const createCategory = useCreatePickerCategory()
  const { add, skip, keepApart, undo, canUndo, done, offers, addMore, closeOffer, closeOffers, ...actions } =
    useReviewActions()
  const [mode, setMode] = useState<ReviewMode>('cards')
  // The categories picked here, by message.
  const [picked, setPicked] = useState<Record<number, number>>({})
  // The merchants the user said are the same as one Rose knows, by the key of the name in the message: every card with
  // that name has the answer. It is saved with the spend.
  const [sameAs, setSameAs] = useState<Record<string, number>>({})
  const undoToast = useRef<number | undefined>(undefined)

  const { added, linked, receiptCounts } = additions.data ?? NO_ADDITIONS
  const receiptsToLose = useReceiptsToLose(receiptCounts)
  const linkedSmsIds = linked.map(({ smsId }) => smsId)
  // Two messages can be of one payment.
  const alreadyInRose = new Set(linked.map(({ transactionId }) => transactionId)).size
  const isThereResult = added.length > 0 || alreadyInRose > 0
  const step: Step = !isThereResult ? 'review' : (steps.at(-1) ?? (hasResult ? 'result' : 'review'))
  const canStepBack = isThereResult && steps.length > 0

  // Undo works only while this screen is open, and so does how the scan went.
  useEffect(
    () => () => {
      hideUndoToast()
      forgetScan()
    },
    []
  )

  // The scan says it when access was taken away after this screen checked it.
  useEffect(() => {
    if (status === 'off') check()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- check is new on each render
  }, [status])

  // Android Back does what the on-screen Back does. Leaving is left to the navigator.
  // Only while this screen is on top: an expense opens over the result.
  useFocusEffect(
    useCallback(() => {
      if (!canStepBack) return
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        stepBack()
        return true
      })
      return () => subscription.remove()
    }, [canStepBack])
  )

  function stepBack() {
    setSteps((opened) => opened.slice(0, -1))
  }

  function open(next: Step) {
    setSteps((opened) => [...opened, next])
  }

  function scanAgain() {
    setSteps([])
    // The scan adds what Rose is sure about by itself.
    closeOffers()
    scan()
  }

  function hideUndoToast() {
    if (undoToast.current !== undefined) hideToast(undoToast.current)
    undoToast.current = undefined
  }

  /** The merchant that a name Rose does not know looks like: the one the user said it is, else the likeliest. */
  function lookalike(merchantRaw: string) {
    const key = merchantLookupKey(merchantRaw)
    if (!key || !merchants.data || merchants.data.find(key)) return null
    const suggestions = merchants.data.suggest(key)
    const said = suggestions.find(({ merchantId }) => merchantId === sameAs[key])
    const merchant = said ?? suggestions[0]
    return merchant ? { key, merchant, confirmed: said !== undefined } : null
  }

  /** The merchant the user said a name is, until it is saved with the spend. */
  function confirmedMerchant(merchantRaw: string) {
    // Most names were not asked about: looking for what they look like, for the whole queue, would be slow.
    if (sameAs[merchantLookupKey(merchantRaw) ?? ''] === undefined) return null
    const found = lookalike(merchantRaw)
    return found?.confirmed ? found.merchant : null
  }

  function queued(spend: ReviewSpend): QueuedSpend | undefined {
    return queue?.find(({ smsId }) => smsId === spend.id)
  }

  function merchantLikeness(spend: ReviewSpend): MerchantLikeness | null {
    const found = lookalike(queued(spend)?.merchantRaw ?? '')
    return found && { name: found.merchant.name, confirmed: found.confirmed }
  }

  function answerMerchant(spend: ReviewSpend, answer: MerchantAnswer) {
    const txn = queued(spend)
    const found = txn && lookalike(txn.merchantRaw)
    if (!found) return
    const { key, merchant } = found
    if (answer === 'different') {
      keepApart(txn, key, merchant.merchantId)
      return
    }
    setSameAs(({ [key]: _, ...others }) => (answer === 'same' ? { ...others, [key]: merchant.merchantId } : others))
  }

  function toSpend(txn: QueuedSpend): ReviewSpend {
    const merchant = knownMerchant(txn, merchants.data) ?? confirmedMerchant(txn.merchantRaw)
    return toReviewSpend(txn, { merchant, categories, pickedId: picked[txn.smsId] })
  }

  function toQuestion({ txn, choice, match }: NonNullable<typeof actions.question>) {
    return {
      spend: toSpend(txn),
      isCategoryPicked: choice.isCategoryPicked,
      recorded: {
        id: match.existingId,
        merchant: match.merchantName,
        category: match.categoryName,
        amount: match.amount,
        date: match.occurredAt,
        source: match.source,
        isDeleted: match.isDeleted,
      },
    } satisfies SameExpenseQuestion
  }
  const question = actions.question && toQuestion(actions.question)

  /** Those of an offer that the user has picked another category for here: they are not like the others. */
  function pickedApart({ more }: MoreOffer): Set<number> {
    const ids = more?.spends.map(({ sms }) => sms.smsId) ?? []
    return new Set(ids.filter((id) => picked[id] !== undefined && picked[id] !== more?.categoryId))
  }

  function toOffer(offer: MoreOffer): MoreSpendsOffer[] {
    const { after, more } = offer
    // Until the spend just added has left the queue, its card is still on top; and it is back there after Undo.
    if (!queue || !more || queue.some(({ smsId }) => smsId === after.smsId)) return []
    const apart = pickedApart(offer)
    const spends = more.spends.map(({ spend }) => spend).filter(({ smsId }) => !apart.has(smsId))
    if (spends.length < 2) return []
    const [{ merchantRaw }] = spends
    const next = queue.findIndex(({ date, smsId }) => date < after.date || (date === after.date && smsId < after.smsId))
    const category = categories.find(({ id }) => id === more.categoryId)
    if (!category) return []
    return [
      {
        id: after.smsId,
        merchant: merchants.data?.find(merchantLookupKey(merchantRaw) ?? '')?.name || merchantRaw,
        count: spends.length,
        total: Math.round(spends.reduce((total, { amount }) => total + amount, 0) * 100) / 100,
        amount: more.amount,
        category,
        latest: spends.slice(0, 3).map(({ smsId, date, amount }) => ({ id: smsId, date: new Date(date), amount })),
        position: next === -1 ? queue.length : next,
      },
    ]
  }

  async function addTogether({ id, merchant }: MoreSpendsOffer) {
    const offer = offers.find(({ after }) => after.smsId === id)
    if (!offer) return
    hideUndoToast()
    const told = await addMore(offer, merchant, pickedApart(offer))
    if (told) tellWithUndo(told)
  }

  /**
   * With Undo in the list, which has none of its own, as the cards do. In the cards TalkBack hears it before the card
   * that comes next, in one announcement: after it, it would seem to be about that card.
   */
  function tellWithUndo(message: string) {
    undoToast.current = showToast(
      mode === 'list'
        ? { message, action: { label: 'Undo', onPress: () => undo({ toFront: false }) } }
        : { message, isSpokenElsewhere: true }
    )
  }

  function addChoice(txn: QueuedSpend, spend: ReviewSpend) {
    return {
      categoryName: spend.category.name,
      isCategoryPicked: picked[txn.smsId] !== undefined,
      sameAsMerchantId: confirmedMerchant(txn.merchantRaw)?.merchantId,
    }
  }

  async function canAdd(spend: ReviewSpend): Promise<boolean> {
    const txn = queued(spend)
    return !!txn && actions.canAdd(txn, addChoice(txn, spend))
  }

  async function addSpend(spend: ReviewSpend): Promise<boolean> {
    const txn = queued(spend)
    if (!txn) return false
    hideUndoToast()
    return tellAdded(spend, await add(txn, addChoice(txn, spend)))
  }

  async function skipSpend(spend: ReviewSpend): Promise<boolean> {
    const txn = queued(spend)
    if (!txn) return false
    hideUndoToast()
    const isDone = await skip(txn)
    if (isDone && mode === 'list') tellWithUndo(`Skipped ${spend.merchant}`)
    return isDone
  }

  async function answerQuestion(choice: SameExpenseChoice) {
    if (!question) return
    hideUndoToast()
    tellAdded(question.spend, await actions.answerQuestion(choice === 'same'))
  }

  /** Says what an Add did, and gives whether it did something. In the cards a new expense needs no words. */
  function tellAdded(spend: ReviewSpend, outcome: AddOutcome | null): boolean {
    if (outcome === null) return false
    if (outcome !== 'added') tellWithUndo(NOT_NEW[outcome])
    else if (mode === 'list') tellWithUndo(`Added ${spend.merchant}`)
    return true
  }

  async function allowSms() {
    if (await allow()) scanAgain()
  }

  // Waits for what a card starts from, so that it does not change its category or its chips while it is looked at.
  // Without the category list every spend would be filed under Other, so there is no card before there is one. The
  // merchants Rose knows and the last uses only suggest: a card goes without them once reading them has failed here.
  // The result is one step back when the review was opened from it. Otherwise a scan stays in reach for a day.
  const canOfferAdded = isThereResult && !canStepBack && now.getTime() - (additions.scanAt ?? 0) < ADDED_OFFERED_FOR
  const isReady =
    queue &&
    status !== 'running' &&
    granted !== undefined &&
    hasDataOrFailed(additions) &&
    categoryList.data &&
    hasDataOrFailed(merchants) &&
    hasDataOrFailed(usage)

  const formatsToReview = formats?.filter(({ status }) => status === PATTERN_STATUS.NeedsReview).length ?? 0
  // In use, and the bank changed its words (#283).
  const formatsToTeach =
    formats?.filter(({ status, stoppedReading }) => status === PATTERN_STATUS.Approved && stoppedReading).length ?? 0
  const openFormats = () => router.push('/(shared)/patterns')

  // The line on the result of a late scan that says reminders exist: it counts once the result is on the screen.
  const remindersOffer = useRemindersOffer(additions.scanAt, Boolean(isReady) && step === 'result')

  if (isReady && step === 'result') {
    return (
      <ScanResultView
        added={added}
        alreadyInRose={alreadyInRose}
        receiptCounts={receiptsToLose}
        waiting={queue.length}
        formats={{ toReview: formatsToReview, toTeach: formatsToTeach, onOpen: openFormats }}
        remindersOffer={
          remindersOffer
            ? { ago: remindersOffer, onTurnOn: () => router.push('/(shared)/settings/reminders') }
            : undefined
        }
        now={now}
        onOpenExpense={(id) => router.push({ pathname: '/(shared)/expense/[id]', params: { id } })}
        onMoveToReview={(id) => takeBack([id])}
        onUndo={() =>
          takeBack(
            added.map(({ id }) => id),
            linkedSmsIds
          )
        }
        onReview={() => open('review')}
        onDone={() => router.back()}
        onBack={canStepBack ? stepBack : () => router.back()}
      />
    )
  }

  return (
    <SmsReviewView
      spends={isReady ? queue.map(toSpend) : undefined}
      now={now}
      mode={mode}
      onMode={setMode}
      categories={categories}
      onSelectCategory={({ id }, categoryId) => setPicked((current) => ({ ...current, [id]: categoryId }))}
      merchantLikeness={merchantLikeness}
      onAnswerMerchant={answerMerchant}
      onCreateCategory={createCategory}
      canAdd={canAdd}
      onAdd={addSpend}
      onSkip={skipSpend}
      question={question}
      onAnswerQuestion={answerQuestion}
      onCloseQuestion={actions.closeQuestion}
      offers={offers.flatMap(toOffer)}
      onAddMore={addTogether}
      onOneByOne={({ id }) => {
        const offer = offers.find(({ after }) => after.smsId === id)
        if (offer) closeOffer(offer)
      }}
      canUndo={canUndo}
      done={done}
      onUndo={() => {
        hideUndoToast()
        undo({ toFront: true })
      }}
      formatsToReview={formatsToReview}
      formatsToTeach={formatsToTeach}
      onOpenFormats={openFormats}
      failed={isLoadingError || categoryList.isLoadingError}
      onRetry={() => {
        if (status === 'failed') scanAgain()
        else refetch()
        categoryList.refetch()
      }}
      inboxFailed={status === 'failed'}
      smsOff={granted === false}
      onAllowSms={allowSms}
      scanned={status === 'read'}
      onScan={scanAgain}
      added={
        canOfferAdded
          ? {
              count: added.length,
              total: added.reduce((total, { amount }) => total + amount, 0),
              alreadyInRose,
            }
          : undefined
      }
      onOpenAdded={() => open('result')}
      skipped={skipped.length}
      onOpenSkipped={() => router.push('/(shared)/skipped-spends')}
      onBack={canStepBack ? stepBack : () => router.back()}
      onHome={() => router.dismissTo('/')}
    />
  )
}
