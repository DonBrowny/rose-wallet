import { useAddReceipts } from '@/hooks/use-add-receipts'
import { useDeleteExpense } from '@/hooks/use-delete-expense'
import { useExpenseReceipts } from '@/hooks/use-expense-receipts'
import { useExpenseScreenshot } from '@/hooks/use-expense-screenshot'
import { useGetExpenseDetail } from '@/hooks/use-get-expense-detail'
import { useMerchantExpenseCount } from '@/hooks/use-merchant-expense-count'
import { useCreatePickerCategory, usePickerCategories } from '@/hooks/use-picker-categories'
import { useRecategoriseExpense } from '@/hooks/use-recategorise-expense'
import { useRestoreExpense } from '@/hooks/use-restore-expense'
import { useTapPause } from '@/hooks/use-tap-pause'
import { getDrizzleDb } from '@/services/database/db'
import { removeFilesOfDeleted } from '@/services/kept-files/kept-files'
import { whenReceiptsAreStored } from '@/services/receipts/add-receipts'
import { hasCamera } from '@/services/receipts/take-photo'
import type { Expense } from '@/types/expense'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { ExpenseDetailView } from '@/ui/organisms/expense-detail-view/expense-detail-view'
import { ReceiptAddSheet } from '@/ui/organisms/receipt-add-sheet/receipt-add-sheet'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useCallback, useRef, useState } from 'react'

/** The merchant whose expenses the switch "Also use for all expenses from …" moves; null for none or Unknown. */
export function switchMerchantId(expense: Pick<Expense, 'merchantId' | 'merchantName'>): number | null {
  if (expense.merchantId == null || expense.merchantName === UNKNOWN_MERCHANT) return null
  return expense.merchantId
}

/**
 * One expense, from a row on Home or All expenses. Deleting it goes back to where it was opened, with an
 * "Expense deleted" toast whose Undo brings it back. Recategorise moves it, or all of its merchant's. The payment
 * screenshot kept with it opens in full, and so do its receipts, which are added here.
 */
export function ExpenseDetailScreen() {
  const router = useRouter()
  const id = Number(useLocalSearchParams<{ id: string }>().id)
  const { data: expense } = useGetExpenseDetail(id)
  const screenshot = useExpenseScreenshot(id)
  const receipts = useExpenseReceipts(id)
  const addReceipts = useAddReceipts(id, receipts.data?.length ?? 0)
  // Each place that comes or goes moves the place to add, or takes it away.
  const canAdd = useTapPause(String((receipts.data?.length ?? 0) + addReceipts.adding))
  const [addSheet, setAddSheet] = useState({ isOpen: false, hasCamera: true })
  const isReceiptOpening = useRef(false)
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

  useFocusEffect(
    useCallback(() => {
      isReceiptOpening.current = false
    }, [])
  )

  // All at once: a screenshot or receipts that came later would push the buttons down, away from a finger.
  if (!expense || screenshot.isPending || receipts.isLoading) return null

  function undo() {
    restoreExpense(id).catch(() => showToast({ message: 'Couldn’t bring the expense back', tone: 'warning' }))
  }

  /** Nothing brings the expense back now. Should this fail, the next start does it. */
  function removeItsFiles() {
    // One that is still being stored goes too.
    whenReceiptsAreStored(id)
      .then(() => removeFilesOfDeleted(getDrizzleDb(), id))
      .catch((error) => console.warn('The files of a deleted expense were not removed', error))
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
          onGone: removeItsFiles,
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

  function openAddSheet() {
    if (canAdd()) setAddSheet({ isOpen: true, hasCamera: hasCamera() })
  }

  /** The camera and the picker cover Rose: the sheet is gone when the user is back. */
  function closeAddSheet() {
    setAddSheet((sheet) => ({ ...sheet, isOpen: false }))
  }

  function openReceipt(receiptId: number) {
    // The second tap of a double tap.
    if (isReceiptOpening.current) return
    isReceiptOpening.current = true
    router.push({ pathname: '/(shared)/expense/[id]/receipt/[receiptId]', params: { id, receiptId } })
  }

  return (
    <>
      <ExpenseDetailView
        expense={expense}
        screenshot={screenshot.data}
        receipts={
          receipts.data && {
            receipts: receipts.data,
            adding: addReceipts.adding,
            onAdd: openAddSheet,
            onOpen: openReceipt,
          }
        }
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
      <ReceiptAddSheet
        visible={addSheet.isOpen}
        hasCamera={addSheet.hasCamera}
        onClose={closeAddSheet}
        onTakePhoto={() => {
          closeAddSheet()
          void addReceipts.takePhoto()
        }}
        onChooseFiles={() => {
          closeAddSheet()
          void addReceipts.chooseFiles()
        }}
      />
    </>
  )
}
