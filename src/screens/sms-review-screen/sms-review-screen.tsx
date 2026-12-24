import { PATTERN_STATUS } from '@/db/schema'
import { useGetAllCategories } from '@/hooks/use-categories'
import { useCategoryUsage } from '@/hooks/use-category-usage'
import { useMerchantCategories } from '@/hooks/use-merchant-categories'
import { useMessageFormats } from '@/hooks/use-message-formats'
import { useCreatePickerCategory, usePickerCategories } from '@/hooks/use-picker-categories'
import { useReviewActions } from '@/hooks/use-review-actions'
import { useSmsAccess } from '@/hooks/use-sms-access'
import { useSMSTransactions } from '@/hooks/use-sms-transactions'
import { useToday } from '@/hooks/use-today'
import type { ReviewSpend } from '@/types/review-spend'
import type { ReviewTxn } from '@/types/sms-parsing'
import { hideToast, showToast } from '@/ui/molecules/toast/toast-host'
import { SmsReviewView, type ReviewMode } from '@/ui/organisms/sms-review-view/sms-review-view'
import { OTHER_LOOK } from '@/utils/category/category-look'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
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
  const merchantCategories = useMerchantCategories()
  const categoryList = useGetAllCategories()
  const usage = useCategoryUsage()
  const categories = usePickerCategories()
  const createCategory = useCreatePickerCategory()
  const { add, skip, undo, canUndo } = useReviewActions()
  const [mode, setMode] = useState<ReviewMode>('cards')
  // The categories picked here, by message.
  const [picked, setPicked] = useState<Record<number, number>>({})
  const undoToast = useRef<number | undefined>(undefined)

  // Undo works only while this screen is open.
  useEffect(() => () => hideUndoToast(), [])

  function hideUndoToast() {
    if (undoToast.current !== undefined) hideToast(undoToast.current)
    undoToast.current = undefined
  }

  function toSpend(txn: ReviewTxn): ReviewSpend {
    const categoryId = picked[txn.smsId] ?? merchantCategories.data?.get(txn.merchantRaw)
    return {
      id: txn.smsId,
      merchant: txn.merchantRaw || UNKNOWN_MERCHANT,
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
    const isDone = await (action === 'add' ? add(txn, spend.category.name) : skip(txn))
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
  // merchants' categories and the last uses only suggest: a card goes without them once reading them has failed here.
  const inboxFailed = data?.inbox === 'failed'
  // Nothing waits, and the messages were not read last time: they failed, or access has just been allowed. Until this
  // read ends nobody knows whether the queue is clear.
  const isRetrying = data?.inbox !== 'read' && granted && queue?.length === 0 && isFetching
  const isReady =
    queue &&
    !isRetrying &&
    granted !== undefined &&
    categoryList.data &&
    hasDataOrFailed(merchantCategories) &&
    hasDataOrFailed(usage)

  return (
    <SmsReviewView
      spends={isReady ? queue.map(toSpend) : undefined}
      now={now}
      mode={mode}
      onMode={setMode}
      categories={categories}
      onSelectCategory={({ id }, categoryId) => setPicked((current) => ({ ...current, [id]: categoryId }))}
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
