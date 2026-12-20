import { daysLeft, safePerDay } from '@/theme/pace'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import { BudgetInput } from '@/ui/organisms/budget-input/budget-input'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { useState } from 'react'

/** Where the slider starts when there is no budget yet (02-Onboarding-budget). */
const SUGGESTED_BUDGET = 60000

export interface EditBudgetSheetProps {
  visible: boolean
  /** The month's name: "August". */
  month: string
  /** Undefined when none is set yet. */
  budget?: number
  /** Spent so far this month, in rupees. */
  spent: number
  /** Day of the month, 1 for the first. */
  day: number
  daysInMonth: number
  onClose: () => void
  onSave: (budget: number) => void
}

/** Changes the monthly budget (06-Home-budget-sheet). Nothing is saved until Save budget. */
export function EditBudgetSheet({
  visible,
  month,
  budget = SUGGESTED_BUDGET,
  spent,
  day,
  daysInMonth,
  onClose,
  onSave,
}: EditBudgetSheetProps) {
  const [draft, setDraft] = useState<number | null>(null)
  const value = draft ?? budget

  function close() {
    setDraft(null)
    onClose()
  }

  function save() {
    onSave(value)
    close()
  }

  const left = daysLeft({ day, daysInMonth })
  const perDay = formatCurrency(Math.round(safePerDay({ spent, budget: value, day, daysInMonth }) ?? 0))

  return (
    <BottomSheet
      testID='edit-budget-sheet'
      visible={visible}
      onClose={close}
      label={`${month} budget`}
      actions={{
        secondary: { label: 'Cancel', onPress: close },
        primary: { label: 'Save budget', onPress: save },
      }}
    >
      <BudgetInput
        testID='budget-input'
        layout='sheet'
        value={value}
        onValueChange={setDraft}
        hint={left === 1 ? `${perDay} for today` : `${perDay} a day for the next ${left} days`}
      />
    </BottomSheet>
  )
}
