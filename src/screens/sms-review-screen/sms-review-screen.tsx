import { PATTERN_STATUS } from '@/db/schema'
import { useGetAllCategories } from '@/hooks/use-categories'
import { useCategoryUsage } from '@/hooks/use-category-usage'
import { useKnownMerchants } from '@/hooks/use-known-merchants'
import { useMessageFormats } from '@/hooks/use-message-formats'
import { useCreatePickerCategory, usePickerCategories } from '@/hooks/use-picker-categories'
import { useReviewActions } from '@/hooks/use-review-actions'
import { useSmsAccess } from '@/hooks/use-sms-access'
import { useSMSTransactions } from '@/hooks/use-sms-transactions'
import { useToday } from '@/hooks/use-today'
import type { MerchantAnswer, MerchantLikeness, ReviewSpend } from '@/types/review-spend'
import type { ReviewTxn } from '@/types/sms-parsing'
import { hideToast, showToast } from '@/ui/molecules/toast/toast-host'
import { SmsReviewView, type ReviewMode } from '@/ui/organisms/sms-review-view/sms-review-view'
import { OTHER_LOOK } from '@/utils/category/category-look'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import type { UseQueryResult } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'

const OTHER = 'Other'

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
  const { granted, allow } = useSmsAccess(now)
  const { data, isLoadingError, isFetching, refetch } = useSMSTransactions(now)
  const queue = data?.spends
  const { data: formats } = useMessageFormats()
  const merchants = useKnownMerchants()
  const categoryList = useGetAllCategories()
  const usage = useCategoryUsage()
  const categories = usePickerCategories()
  const createCategory = useCreatePickerCategory()
  const { add, skip, keepApart, undo, canUndo } = useReviewActions()
  const [mode, setMode] = useState<ReviewMode>('cards')
  // The categories picked here, by message.
  const [picked, setPicked] = useState<Record<number, number>>({})
  // The merchants the user said are the same as one Rose knows, by the key of the name in the message: every card with
  // that name has the answer. It is saved with the spend.
  const [sameAs, setSameAs] = useState<Record<string, number>>({})
  const undoToast = useRef<number | undefined>(undefined)

  // Undo works only while this screen is open.
  useEffect(() => () => hideUndoToast(), [])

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

  function rawMerchant(spend: ReviewSpend): string {
    return queue?.find(({ smsId }) => smsId === spend.id)?.merchantRaw ?? ''
  }

  function merchantLikeness(spend: ReviewSpend): MerchantLikeness | null {
    const found = lookalike(rawMerchant(spend))
    return found && { name: found.merchant.name, confirmed: found.confirmed }
  }

  function answerMerchant(spend: ReviewSpend, answer: MerchantAnswer) {
    const found = lookalike(rawMerchant(spend))
    if (!found) return
    const { key, merchant } = found
    if (answer === 'different') {
      keepApart(key, merchant.merchantId)
      return
    }
    setSameAs(({ [key]: _, ...others }) => (answer === 'same' ? { ...others, [key]: merchant.merchantId } : others))
  }

  function toSpend(txn: ReviewTxn): ReviewSpend {
    const key = merchantLookupKey(txn.merchantRaw)
    const merchant = (key && merchants.data?.find(key)) || confirmedMerchant(txn.merchantRaw)
    const categoryId = picked[txn.smsId] ?? merchant?.categoryId
    return {
      id: txn.smsId,
      merchant: merchant?.name || txn.merchantRaw || UNKNOWN_MERCHANT,
      amount: txn.amount,
      date: new Date(txn.date),
      sender: txn.sender,
      message: txn.body,
      category: categories.find(({ id }) => id === categoryId) ??
        categories.find(({ name }) => name === OTHER) ?? { id: null, name: OTHER, look: OTHER_LOOK },
    }
  }

  async function review(spend: ReviewSpend, action: 'add' | 'skip'): Promise<boolean> {
    const txn = queue?.find(({ smsId }) => smsId === spend.id)
    if (!txn) return false
    hideUndoToast()
    const isDone = await (action === 'add'
      ? add(txn, {
          categoryName: spend.category.name,
          isCategoryPicked: picked[txn.smsId] !== undefined,
          sameAsMerchantId: confirmedMerchant(txn.merchantRaw)?.merchantId,
        })
      : skip(txn))
    // The list has no Undo of its own, as the cards do.
    if (isDone && mode === 'list') {
      undoToast.current = showToast({
        message: `${action === 'add' ? 'Added' : 'Skipped'} ${spend.merchant}`,
        action: { label: 'Undo', onPress: () => undo({ toFront: false }) },
      })
    }
    return isDone
  }

  async function allowSms() {
    if (await allow()) refetch()
  }

  // Waits for what a card starts from, so that it does not change its category or its chips while it is looked at.
  // Without the category list every spend would be filed under Other, so there is no card before there is one. The
  // merchants Rose knows and the last uses only suggest: a card goes without them once reading them has failed here.
  const inboxFailed = data?.inbox === 'failed'
  // Nothing waits, and the messages were not read last time: they failed, or access has just been allowed. Until this
  // read ends nobody knows whether the queue is clear.
  const isRetrying = data?.inbox !== 'read' && granted && queue?.length === 0 && isFetching
  const isReady =
    queue &&
    !isRetrying &&
    granted !== undefined &&
    categoryList.data &&
    hasDataOrFailed(merchants) &&
    hasDataOrFailed(usage)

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
      onAdd={(spend) => review(spend, 'add')}
      onSkip={(spend) => review(spend, 'skip')}
      canUndo={canUndo}
      onUndo={() => {
        hideUndoToast()
        undo({ toFront: true })
      }}
      formats={
        formats && {
          toReview: formats.filter(({ status }) => status === PATTERN_STATUS.NeedsReview).length,
          total: formats.length,
        }
      }
      onOpenFormats={() => router.push('/(shared)/patterns')}
      failed={isLoadingError || categoryList.isLoadingError}
      onRetry={() => {
        refetch()
        categoryList.refetch()
      }}
      inboxFailed={inboxFailed}
      // Access can go after it was checked. While the messages are read again, it may just have been allowed.
      smsOff={granted === false || (data?.inbox === 'off' && !isFetching)}
      onAllowSms={allowSms}
      onBack={() => router.back()}
      onHome={() => router.dismissTo('/')}
    />
  )
}
