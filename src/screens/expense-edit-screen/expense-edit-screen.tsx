import { useGetExpenseDetail } from '@/hooks/use-get-expense-detail'
import { useMerchantExpenseCount } from '@/hooks/use-merchant-expense-count'
import { useCreatePickerCategory, usePickerCategories } from '@/hooks/use-picker-categories'
import { useUpdateExpense } from '@/hooks/use-update-expense'
import { switchMerchantId } from '@/screens/expense-detail-screen/expense-detail-screen'
import type { Expense } from '@/types/expense'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { ExpenseEditView } from '@/ui/organisms/expense-edit-view/expense-edit-view'
import { expenseCategoryLook } from '@/utils/category/category-look'
import { isTypedWithoutName } from '@/utils/expense/expense-title'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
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
  const categories = usePickerCategories()
  const createCategory = useCreatePickerCategory()
  const [merchant, setMerchant] = useState(isTypedWithoutName(expense) ? '' : expense.merchantName)
  // Null until the sheet moves the expense: then the chosen category, and whether the merchant's follow.
  const [moved, setMoved] = useState<{ categoryId: number; allFromMerchant: boolean } | null>(null)
  const [recategorising, setRecategorising] = useState(false)
  const [amountText, setAmountText] = useState(String(expense.amount))
  const amount = parseAmount(amountText)
  // The switch moves the saved merchant's expenses: it is left out once the merchant is renamed.
  const isSameMerchant = merchant.trim() === expense.merchantName
  const merchantId = isSameMerchant ? switchMerchantId(expense) : null
  const past = useMerchantExpenseCount(merchantId, expense.id).data

  const categoryId = moved?.categoryId ?? expense.categoryId ?? null
  const chosen = moved ? categories.find((category) => category.id === moved.categoryId) : undefined
  const category = {
    id: categoryId,
    name: chosen?.name ?? expense.categoryName,
    look: chosen?.look ?? expenseCategoryLook(expense),
  }

  function save() {
    if (amount === null || updateExpense.isPending) return
    updateExpense.mutate(
      {
        id: expense.id,
        amount,
        merchantName: merchantLookupKey(merchant) ? merchant.trim() : null,
        isCorrection: merchantLookupKey(merchant) === merchantLookupKey(expense.merchantName),
        categoryId,
        allFromMerchant: !!moved?.allFromMerchant && merchantId !== null,
      },
      {
        onSuccess: (savedAs) => {
          router.back()
          if (savedAs) showToast({ message: `Saved under ${savedAs}` })
        },
      }
    )
  }

  return (
    <ExpenseEditView
      expense={expense}
      merchant={merchant}
      category={category}
      amount={amountText}
      onChangeMerchant={setMerchant}
      onPressCategory={() => setRecategorising(true)}
      recategorise={{
        visible: recategorising,
        categories,
        pastExpenseCount: merchantId === null ? null : (past?.count ?? null),
        merchantSetting: past?.setting,
        onClose: () => setRecategorising(false),
        onCreateCategory: createCategory,
        onMove: (id, allFromMerchant) => setMoved({ categoryId: id, allFromMerchant }),
      }}
      onChangeAmount={setAmountText}
      onBack={() => router.back()}
      onSave={save}
      saveDisabled={amount === null || updateExpense.isPending}
    />
  )
}
