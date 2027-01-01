import { useExpenseReceipts, useRemoveReceipt } from '@/hooks/use-expense-receipts'
import { useGetExpenseDetail } from '@/hooks/use-get-expense-detail'
import { useReceiptPaper } from '@/hooks/use-receipt-paper'
import { useShareReceipt } from '@/hooks/use-share-receipt'
import type { KeptReceipt } from '@/types/receipt'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { ReceiptView } from '@/ui/organisms/receipt-view/receipt-view'
import { RECEIPT_REMOVED, receiptPaperLabel, receiptProblemToast } from '@/utils/receipt/receipt-words'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, BackHandler } from 'react-native'

/** The one that takes the place of the removed one: the next, or the one before the last. */
function takesItsPlace(receipts: KeptReceipt[], removedId: number): KeptReceipt | undefined {
  const index = receipts.findIndex(({ id }) => id === removedId)
  return receipts[index + 1] ?? receipts[index - 1]
}

/**
 * One receipt of an expense, opened, from its small picture on Expense detail. The strip shows the others. Back leads to
 * the expense, also when a link opened this screen, and so does the bin once none is left.
 */
export function ReceiptScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ id: string; receiptId: string }>()
  const id = Number(params.id)
  // `next` takes the place of the one that is being removed, from the moment it is gone.
  const [show, setShow] = useState<{ id: number; next?: number }>(() => ({ id: Number(params.receiptId) }))
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const expense = useGetExpenseDetail(id)
  const receipts = useExpenseReceipts(id)
  const removeReceipt = useRemoveReceipt(id)
  const { isPreparing, share } = useShareReceipt()
  const find = (receiptId?: number) => receipts.data?.find((receipt) => receipt.id === receiptId)
  const shown = find(show.id) ?? find(show.next)
  const { paper, showPages, retry } = useReceiptPaper(shown)
  /** What TalkBack hears of a removal, once the next receipt is on the table: "Loading the receipt" would break it off. */
  const toSay = useRef<string | null>(null)

  useEffect(() => {
    if (toSay.current === null || paper.status === 'loading') return
    AccessibilityInfo.announceForAccessibility(toSay.current)
    toSay.current = null
  }, [paper.status])

  // Only a read that has ended tells, as on the screenshot's screen.
  const isExpenseGone = !expense.isFetching && !expense.data
  const isGone = isExpenseGone || (!receipts.isFetching && !shown)

  const goToExpense = useCallback(
    () => router.dismissTo({ pathname: '/(shared)/expense/[id]', params: { id } }),
    [router, id]
  )

  // Android Back does what the on-screen Back does. An open question closes itself on it.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        goToExpense()
        return true
      })
      return () => subscription.remove()
    }, [goToExpense])
  )

  // Nothing to show: it was removed, the expense was deleted on another screen, or a link named one that is not there.
  // Only while the user sees this screen, or it would close the one over it.
  useFocusEffect(
    useCallback(() => {
      if (isExpenseGone) router.dismissTo('/')
      else if (isGone) goToExpense()
    }, [router, isExpenseGone, isGone, goToExpense])
  )

  if (!expense.data || !receipts.data || !shown) return null

  function confirmRemove(all: KeptReceipt[], removed: KeptReceipt) {
    if (removeReceipt.isPending) return
    const next = takesItsPlace(all, removed.id)
    setShow({ id: removed.id, next: next?.id })
    removeReceipt.mutate(removed.id, {
      onSuccess: () => {
        setConfirmingRemove(false)
        if (next) toSay.current = `${RECEIPT_REMOVED}. ${paperOf(next, all, removed.id)}`
        else AccessibilityInfo.announceForAccessibility(RECEIPT_REMOVED)
      },
      onError: (error) => {
        console.warn('A receipt was not removed', error)
        setConfirmingRemove(false)
        showToast(receiptProblemToast({ kind: 'not-removed' }))
      },
    })
  }

  return (
    <ReceiptView
      receipts={receipts.data}
      shownId={shown.id}
      paper={paper}
      amount={expense.data.amount}
      onBack={goToExpense}
      onShow={(receiptId) => setShow({ id: receiptId })}
      onPagesInView={showPages}
      onRetry={retry}
      isPreparingShare={isPreparing}
      onShare={() => void share(shown.id)}
      confirmingRemove={confirmingRemove}
      onRemove={() => setConfirmingRemove(true)}
      onCancelRemove={() => setConfirmingRemove(false)}
      onConfirmRemove={() => confirmRemove(receipts.data, shown)}
    />
  )
}

/** What TalkBack says of the one shown now, among those that are left. */
function paperOf(receipt: KeptReceipt, before: KeptReceipt[], removedId: number): string {
  const left = before.filter(({ id }) => id !== removedId)
  const position = { index: left.indexOf(receipt), total: left.length }
  return receiptPaperLabel(receipt.kind, position, 0, receipt.addedAt)
}
