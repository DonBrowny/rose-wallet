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
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'

const OTHER = 'Other'

/** The spends found in messages, to add to the ledger or skip. */
export function SmsReviewScreen() {
  const router = useRouter()
  const now = useToday()
  const { granted, allow } = useSmsAccess(now)
  const { data: queue, isLoadingError, refetch } = useSMSTransactions(now)
  const { data: formats } = useMessageFormats()
  const { data: merchantCategories, isFetched: hasReadMerchants } = useMerchantCategories()
  const { isFetched: hasReadCategories } = useGetAllCategories()
  const { isFetched: hasReadUsage } = useCategoryUsage()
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
    const categoryId = picked[txn.smsId] ?? merchantCategories?.get(txn.merchantRaw)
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

  // Waits for the categories and when each was last used, so that a card does not change its category or its chips
  // while it is looked at. Only for the first result or error of each: a read that failed is "pending" again every
  // time it is tried, which would hide the cards.
  const isReady = queue && granted !== undefined && hasReadCategories && hasReadUsage && hasReadMerchants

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
      failed={isLoadingError}
      onRetry={() => refetch()}
      smsOff={granted === false}
      onAllowSms={allowSms}
      onBack={() => router.back()}
      onHome={() => router.dismissTo('/')}
    />
  )
}
