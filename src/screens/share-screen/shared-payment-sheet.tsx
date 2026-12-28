import { TAP_PAUSE } from '@/hooks/use-tap-pause'
import type { PickerCategory, RecategoriseWording } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { RecategoriseSheet } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { ScreenshotSheet } from '@/ui/organisms/screenshot-sheet/screenshot-sheet'
import type { ScreenshotSheetState } from '@/ui/organisms/screenshot-sheet/screenshot-sheet-state'
import { useRef, useState } from 'react'
import { categoryIdOf } from './payment-form'
import { sheetStateOf } from './shared-payment-state'
import { useShareBack } from './use-share-back'
import { useSharedPayment } from './use-shared-payment'

interface SharedPaymentSheetProps {
  uri: string
  visible: boolean
  isReady: boolean
  /** Rose may add or change something before the user has said anything. */
  canActAlone: boolean
  /** The user answered something in the sheet. */
  onTouched: () => void
  /** Slides the sheet away. */
  onHide: () => void
  /** The image is not needed any more. */
  onLeft: () => void
  onFailed: (reason: string) => void
}

/** For a payment that is not added yet. One that is added is moved, as in Expense detail. */
const CHOOSE: Pick<RecategoriseWording, 'title' | 'action' | 'create'> = {
  title: 'Choose a category',
  action: (category) => (category ? `Use ${category}` : 'Use'),
  create: 'Create and use',
}

/** A shared screenshot, from reading it to what became of it (75 to 81). */
export function SharedPaymentSheet(props: SharedPaymentSheetProps) {
  const { uri, visible, isReady, canActAlone, onTouched, onHide, onLeft, onFailed } = props
  const payment = useSharedPayment({ uri, isReady, canActAlone, onTouched, onFailed })
  const { view, facts, form } = payment
  const state = sheetStateOf(view, facts, form)
  const [isPicking, setIsPicking] = useState(false)
  // A new one for each time it opens: it keeps what was chosen in it until it is closed from inside.
  const [pickers, setPickers] = useState(0)
  const pickerOpenedAt = useRef(0)

  function leave(isCancel = false) {
    if (!visible) return
    setIsPicking(false)
    onHide()
    void payment.leave({ isCancel }).finally(onLeft)
  }

  function openCategories() {
    onTouched()
    payment.stopEditing()
    pickerOpenedAt.current = Date.now()
    setPickers((count) => count + 1)
    setIsPicking(true)
  }

  useShareBack(visible, () => {
    if (!isPicking) leave()
    // Until this sheet has slid away, the library would take its coming back for a close.
    else if (Date.now() - pickerOpenedAt.current > TAP_PAUSE) setIsPicking(false)
  })

  async function undo() {
    if (await payment.undo()) leave()
  }

  const categories: PickerCategory[] = facts?.categories ?? []
  const chosenId = view.kind === 'added' ? view.categoryId : facts && form ? categoryIdOf(facts, form) : null
  const merchant = merchantIn(state)

  return (
    <>
      {/* One sheet at a time: the library would close this one for good when another one opens over it (5.2.14 takes
          "minimized" for dismissed), and TalkBack could reach both. */}
      <ScreenshotSheet
        visible={visible && !isPicking}
        state={state}
        isSaving={payment.isSaving}
        problem={payment.problem}
        onClose={() => leave()}
        onCancel={() => leave(true)}
        onUndo={undo}
        onDone={() => leave()}
        onAdd={payment.add}
        onEditAmount={payment.editAmount}
        onChangeAmount={(amount) => payment.changeForm({ amount })}
        onChangeMerchant={(name) => payment.changeForm({ merchant: name })}
        onSelectCategory={payment.chooseCategory}
        onOpenCategories={openCategories}
        // One the user deleted stays that, and nothing of the image is kept.
        onSameExpense={() =>
          view.kind === 'already-recorded' && view.recorded.isDeleted ? leave() : payment.sameExpense()
        }
        onAddAsNew={payment.addAsNew}
        onAddAnyway={payment.addAnyway}
      />
      <RecategoriseSheet
        key={pickers}
        visible={visible && isPicking}
        merchantName={merchant}
        categories={categories}
        currentCategoryId={chosenId}
        pastExpenseCount={null}
        wording={view.kind === 'added' ? undefined : { ...CHOOSE, label: `Category · ${merchant}` }}
        onClose={() => setIsPicking(false)}
        onMove={payment.chooseCategory}
        onCreateCategory={payment.createCategory}
      />
    </>
  )
}

function merchantIn(state: ScreenshotSheetState): string {
  return 'merchant' in state && state.merchant ? state.merchant : 'This payment'
}
