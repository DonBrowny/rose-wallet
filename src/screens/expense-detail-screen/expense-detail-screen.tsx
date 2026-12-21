import { useDeleteExpense } from '@/hooks/use-delete-expense'
import { useGetExpenseDetail } from '@/hooks/use-get-expense-detail'
import { useRestoreExpense } from '@/hooks/use-restore-expense'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { ExpenseDetailView } from '@/ui/organisms/expense-detail-view/expense-detail-view'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'

/**
 * One expense, from a row on Home or All expenses. Deleting it goes back to where it was opened, with an
 * "Expense deleted" toast whose Undo brings it back.
 */
export function ExpenseDetailScreen() {
  const router = useRouter()
  const id = Number(useLocalSearchParams<{ id: string }>().id)
  const { data: expense } = useGetExpenseDetail(id)
  const deleteExpense = useDeleteExpense()
  const restoreExpense = useRestoreExpense()
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  if (!expense) return null

  function undo() {
    restoreExpense(id).catch(() => showToast({ message: 'Couldn’t bring the expense back', tone: 'warning' }))
  }

  function confirmDelete() {
    if (deleteExpense.isPending) return
    deleteExpense.mutate(id, {
      onSuccess: () => {
        setConfirmingDelete(false)
        router.back()
        showToast({ message: 'Expense deleted', action: { label: 'Undo', onPress: undo } })
      },
    })
  }

  return (
    <ExpenseDetailView
      expense={expense}
      confirmingDelete={confirmingDelete}
      onBack={() => router.back()}
      onDelete={() => setConfirmingDelete(true)}
      onCancelDelete={() => setConfirmingDelete(false)}
      onConfirmDelete={confirmDelete}
      onEdit={() => router.push({ pathname: '/(shared)/expense/[id]/edit', params: { id } })}
    />
  )
}
