import { useDeleteExpense } from '@/hooks/use-delete-expense'
import { useExpenseScreenshot } from '@/hooks/use-expense-screenshot'
import { useGetExpenseDetail } from '@/hooks/use-get-expense-detail'
import { useMerchantExpenseCount } from '@/hooks/use-merchant-expense-count'
import { useCreatePickerCategory, usePickerCategories } from '@/hooks/use-picker-categories'
import { useRecategoriseExpense } from '@/hooks/use-recategorise-expense'
import { useRestoreExpense } from '@/hooks/use-restore-expense'
import { getDrizzleDb } from '@/services/database/db'
import { removeScreenshotOfDeleted } from '@/services/screenshots/screenshots'
import type { Expense } from '@/types/expense'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { ExpenseDetailView } from '@/ui/organisms/expense-detail-view/expense-detail-view'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'

/** The merchant whose expenses the switch "Also use for all expenses from …" moves; null for none or Unknown. */
export function switchMerchantId(expense: Pick<Expense, 'merchantId' | 'merchantName'>): number | null {
  if (expense.merchantId == null || expense.merchantName === UNKNOWN_MERCHANT) return null
  return expense.merchantId
}

/**
 * One expense, from a row on Home or All expenses. Deleting it goes back to where it was opened, with an
 * "Expense deleted" toast whose Undo brings it back. Recategorise moves it, or all of its merchant's. The payment
 * screenshot kept with it opens in full.
 */
export function ExpenseDetailScreen() {
  const router = useRouter()
  const id = Number(useLocalSearchParams<{ id: string }>().id)
  const { data: expense } = useGetExpenseDetail(id)
  const screenshot = useExpenseScreenshot(id)
  const deleteExpense = useDeleteExpense()
  const restoreExpense = useRestoreExpense()
  const recategoriseExpense = useRecategoriseExpense()
  const categories = usePickerCategories()
  const createCategory = useCreatePickerCategory()
  const merchantId = expense ? switchMerchantId(expense) : null
  const past = useMerchantExpenseCount(merchantId, id).data
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [recategorising, setRecategorising] = useState(false)

  // A link whose id is no number: there is nothing to show, and no Back button without an expense.
  useFocusEffect(
    useCallback(() => {
      if (!Number.isInteger(id)) router.dismissTo('/')
    }, [router, id])
  )

  // Both at once: a screenshot that came later would push the buttons down, away from a finger.
  if (!expense || screenshot.isPending) return null

  function undo() {
    restoreExpense(id).catch(() => showToast({ message: 'Couldn’t bring the expense back', tone: 'warning' }))
  }

  /** Nothing brings the expense back now. Should this fail, the next start does it. */
  function removeItsScreenshot() {
    removeScreenshotOfDeleted(getDrizzleDb(), id).catch((error) =>
      console.warn('The screenshot of a deleted expense was not removed', error)
    )
  }

  function confirmDelete() {
    if (deleteExpense.isPending) return
    deleteExpense.mutate(id, {
      onSuccess: () => {
        setConfirmingDelete(false)
        router.back()
        showToast({
          message: 'Expense deleted',
          action: { label: 'Undo', onPress: undo },
          onGone: removeItsScreenshot,
        })
      },
    })
  }

  function move(categoryId: number, allFromMerchant: boolean) {
    recategoriseExpense.mutate(
      { id, categoryId, merchantId, allFromMerchant },
      { onError: () => showToast({ message: 'Couldn’t move the expense', tone: 'warning' }) }
    )
  }

  return (
    <ExpenseDetailView
      expense={expense}
      screenshot={screenshot.data}
      onOpenScreenshot={() => router.push({ pathname: '/(shared)/expense/[id]/screenshot', params: { id } })}
      confirmingDelete={confirmingDelete}
      onBack={() => router.back()}
      onDelete={() => setConfirmingDelete(true)}
      onCancelDelete={() => setConfirmingDelete(false)}
      onConfirmDelete={confirmDelete}
      onRecategorise={() => setRecategorising(true)}
      recategorise={{
        visible: recategorising,
        categories,
        pastExpenseCount: merchantId === null ? null : (past?.count ?? null),
        merchantSetting: past?.setting,
        onClose: () => setRecategorising(false),
        onCreateCategory: createCategory,
        onMove: move,
      }}
      onEdit={() => router.push({ pathname: '/(shared)/expense/[id]/edit', params: { id } })}
    />
  )
}
