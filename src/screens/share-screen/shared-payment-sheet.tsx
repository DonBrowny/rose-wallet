import type { SharePlace } from '@/types/share-place'
import type { PickerCategory, RecategoriseWording } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { RecategoriseSheet } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { ScreenshotSheet } from '@/ui/organisms/screenshot-sheet/screenshot-sheet'
import type { ScreenshotSheetState } from '@/ui/organisms/screenshot-sheet/screenshot-sheet-state'
import { useState } from 'react'
import { categoryIdOf } from './payment-form'
import { sheetStateOf } from './shared-payment-state'
import { useShareBack } from './use-share-back'
import { useSharedPayment } from './use-shared-payment'

interface SharedPaymentSheetProps {
  /** The share. */
  id: string
  uri: string
  /** Which image of the share it is. */
  place?: SharePlace
  visible: boolean
  isReady: boolean
  /** Rose may add or change something before the user has said anything. */
  canActAlone: boolean
  /** Rose did, and the sheet says so. */
  onActedAlone: () => void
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
  const { id, uri, place, visible, isReady, canActAlone, onActedAlone, onTouched, onHide, onLeft, onFailed } = props
  const payment = useSharedPayment({ id, uri, isReady, canActAlone, onActedAlone, onTouched, onFailed })
  const { view, facts, form } = payment
  const state = sheetStateOf(view, facts, form)
  // The categories. A new sheet for each time they open: it keeps what was chosen in it until it is closed from inside.
  const [picker, setPicker] = useState({ key: 0, isOpen: false })
  const isPicking = picker.isOpen
  const closeCategories = () => setPicker(({ key }) => ({ key, isOpen: false }))

  function leave(isCancel = false) {
    if (!visible) return
    closeCategories()
    onHide()
    void payment.leave({ isCancel }).finally(onLeft)
  }

  function openCategories() {
    onTouched()
    payment.stopEditing()
    // Once for a double tap: a sheet that is replaced as it opens stays behind, unseen, and TalkBack can reach it.
    setPicker((current) => (current.isOpen ? current : { key: current.key + 1, isOpen: true }))
  }

  useShareBack(visible, () => {
    if (isPicking) closeCategories()
    else leave()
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
        place={place}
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
        onRememberName={payment.rememberName}
      />
      <RecategoriseSheet
        key={picker.key}
        visible={visible && isPicking}
        merchantName={merchant}
        categories={categories}
        currentCategoryId={chosenId}
        pastExpenseCount={null}
        wording={view.kind === 'added' ? undefined : { ...CHOOSE, label: `Category · ${merchant}` }}
        onClose={closeCategories}
        onMove={payment.chooseCategory}
        onCreateCategory={payment.createCategory}
      />
    </>
  )
}

function merchantIn(state: ScreenshotSheetState): string {
  return 'merchant' in state && state.merchant ? state.merchant : 'This payment'
}
