import { useEntryCategories } from '@/hooks/use-entry-categories'
import { useIsKeyboardShown } from '@/hooks/use-is-keyboard-shown'
import { useNow } from '@/hooks/use-now'
import { useSaveTypedExpense } from '@/hooks/use-save-typed-expense'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { ManualEntryView } from '@/ui/organisms/manual-entry-view/manual-entry-view'
import { ENTRY_FOOTER_HEIGHT } from '@/ui/organisms/manual-entry-view/manual-entry-view.styles'
import { typeAmount } from '@/utils/expense/type-amount'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Keyboard } from 'react-native'
import { UnistylesRuntime } from 'react-native-unistyles'

/** Type in an expense that no message or statement brings. Save goes Home, whose totals have it at once. */
export function ManualEntryScreen() {
  const router = useRouter()
  const categories = useEntryCategories()
  const isKeyboardShown = useIsKeyboardShown()
  const now = useNow()
  const saveExpense = useSaveTypedExpense({
    onSuccess: () => showToast({ message: 'Expense saved' }),
    onError: () =>
      showToast({
        message: 'Couldn’t save the expense',
        tone: 'warning',
        bottomOffset: ENTRY_FOOTER_HEIGHT + UnistylesRuntime.insets.bottom,
      }),
  })
  const [amount, setAmount] = useState('')
  const [pickedId, setPickedId] = useState<number | null>(null)
  const [name, setName] = useState('')
  // The first category is chosen until the user picks another.
  const categoryId = pickedId ?? categories[0]?.id ?? null

  function save() {
    // The keyboard would cover the toast.
    Keyboard.dismiss()
    saveExpense.mutate(
      { amount: Number(amount), categoryId, isCategoryPicked: pickedId !== null, name, occurredAt: new Date() },
      // Not called once the user has left: they stay where they went.
      { onSuccess: () => router.dismissTo('/(tabs)') }
    )
  }

  return (
    <ManualEntryView
      amount={amount}
      onAmountKey={(key) => setAmount((current) => typeAmount(current, key))}
      onPressAmount={() => Keyboard.dismiss()}
      now={now}
      categories={categories}
      categoryId={categoryId}
      onSelectCategory={setPickedId}
      name={name}
      onChangeName={setName}
      isKeyboardShown={isKeyboardShown}
      isSaving={saveExpense.isPending || saveExpense.isSuccess}
      onBack={() => router.back()}
      onSave={save}
    />
  )
}
