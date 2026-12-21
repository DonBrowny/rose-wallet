import { useDeleteExpense } from '@/hooks/use-delete-expense'
import { useGetExpenseDetail } from '@/hooks/use-get-expense-detail'
import { ExpenseDetailView } from '@/ui/organisms/expense-detail-view/expense-detail-view'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'

/** One expense, from a row on Home or All expenses. Deleting it goes back to where it was opened. */
export function ExpenseDetailScreen() {
  const router = useRouter()
  const id = Number(useLocalSearchParams<{ id: string }>().id)
  const { data: expense } = useGetExpenseDetail(id)
  const deleteExpense = useDeleteExpense()
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  if (!expense) return null

  function confirmDelete() {
    if (deleteExpense.isPending) return
    deleteExpense.mutate(id, {
      onSuccess: () => {
        setConfirmingDelete(false)
        router.back()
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
