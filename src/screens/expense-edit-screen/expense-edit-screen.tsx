import { useGetExpenseDetail } from '@/hooks/use-get-expense-detail'
import { useUpdateExpense } from '@/hooks/use-update-expense'
import type { Expense } from '@/types/expense'
import { ExpenseEditView } from '@/ui/organisms/expense-edit-view/expense-edit-view'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'

/** A number above zero typed in the amount field, or null. */
export function parseAmount(text: string): number | null {
  const amount = Number(text.replace(/,/g, '').trim())
  return text.trim() !== '' && Number.isFinite(amount) && amount > 0 ? amount : null
}

/** Edit an expense; Save goes back to its detail. */
export function ExpenseEditScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id)
  const { data: expense } = useGetExpenseDetail(id)
  if (!expense) return null
  return <ExpenseEditForm expense={expense} />
}

// Mounted once the expense has loaded, so the fields start from it.
function ExpenseEditForm({ expense }: { expense: Expense }) {
  const router = useRouter()
  const updateExpense = useUpdateExpense()
  const [merchant, setMerchant] = useState(expense.merchantName)
  const [category, setCategory] = useState(expense.categoryName)
  const [amountText, setAmountText] = useState(String(expense.amount))
  const amount = parseAmount(amountText)

  function save() {
    if (amount === null || updateExpense.isPending) return
    updateExpense.mutate(
      {
        id: expense.id,
        amount,
        merchantName: merchant.trim() || 'Unknown',
        categoryName: category.trim() || 'Other',
      },
      { onSuccess: () => router.back() }
    )
  }

  return (
    <ExpenseEditView
      expense={expense}
      merchant={merchant}
      category={category}
      amount={amountText}
      onChangeMerchant={setMerchant}
      onChangeCategory={setCategory}
      onChangeAmount={setAmountText}
      onBack={() => router.back()}
      onSave={save}
      saveDisabled={amount === null || updateExpense.isPending}
    />
  )
}
