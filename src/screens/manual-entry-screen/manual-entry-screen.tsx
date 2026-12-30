import { useEntryCategories } from '@/hooks/use-entry-categories'
import { useIsKeyboardShown } from '@/hooks/use-is-keyboard-shown'
import { useNow } from '@/hooks/use-now'
import { useReceiptAddSheet } from '@/hooks/use-receipt-add-sheet'
import { useReceiptDrafts } from '@/hooks/use-receipt-drafts'
import { useSavingOverlay } from '@/hooks/use-saving-overlay'
import { receiptToasts } from '@/hooks/tell-receipts'
import { useSaveTypedExpense } from '@/hooks/use-save-typed-expense'
import { useTapPause } from '@/hooks/use-tap-pause'
import type { TypedExpense } from '@/services/transaction-ingest/save-typed-expense'
import type { RecordedMatch, TypedSaveOutcome } from '@/services/transaction-ingest/save-typed-with-receipts'
import type { SameExpenseQuestion } from '@/types/review-spend'
import { queueToast, showToast } from '@/ui/molecules/toast/toast-host'
import { ManualEntryView } from '@/ui/organisms/manual-entry-view/manual-entry-view'
import { ReceiptAddSheet } from '@/ui/organisms/receipt-add-sheet/receipt-add-sheet'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { SameExpenseSheet } from '@/ui/organisms/same-expense-sheet/same-expense-sheet'
import { UNCATEGORIZED_LOOK } from '@/utils/category/category-look'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { typeAmount } from '@/utils/expense/type-amount'
import {
  receiptsJoinedMessage,
  receiptsNotKept,
  receiptsThatFit,
  waitingForReceiptsNote,
} from '@/utils/receipt/receipt-words'
import { RECEIPTS_ON } from '@/utils/receipt/receipts-on'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Keyboard } from 'react-native'

/** The typed expense beside the recorded one it may be. Nothing is saved until the user answers. */
interface OpenQuestion {
  expense: TypedExpense
  recorded: RecordedMatch
  /** The merchant, or blank. */
  typedAs: string
}

/** What the toast on Home says. */
function savedMessage(outcome: Exclude<TypedSaveOutcome, { status: 'ask' }>): string {
  switch (outcome.status) {
    case 'saved':
      return outcome.savedAs ? `Expense saved under ${outcome.savedAs}` : 'Expense saved'
    case 'joined': {
      const { kept, title, amount } = outcome
      return kept > 0 ? receiptsJoinedMessage(kept, title, amount) : 'Already recorded'
    }
    case 'stays-deleted':
      return 'It stays deleted'
  }
}

/**
 * Type in an expense that no message or statement brings. Save goes Home, whose totals have it at once. Receipts can be put
 * with it before it is saved, and then Rose asks first when the expense may be one that she has.
 */
export function ManualEntryScreen() {
  const router = useRouter()
  const categories = useEntryCategories()
  const isKeyboardShown = useIsKeyboardShown()
  const now = useNow()
  const drafts = useReceiptDrafts()
  const { openAddSheet, sheetProps } = useReceiptAddSheet(drafts)
  // Each receipt that comes or goes moves the crosses and the place to add.
  const canTapReceipts = useTapPause(`${drafts.receipts.map(({ id }) => id).join()}+${drafts.adding}`)
  const [question, setQuestion] = useState<OpenQuestion | null>(null)
  const [overlay, overlayControl] = useSavingOverlay()
  const saveExpense = useSaveTypedExpense(drafts.form, overlayControl, {
    onSuccess: (outcome) => {
      if (outcome.status !== 'ask') showToast({ message: savedMessage(outcome) })
      if (outcome.status === 'saved' || outcome.status === 'joined') {
        receiptToasts(outcome.refused, { leftOut: 0, room: outcome.refused.length }, null).forEach(queueToast)
      }
      drafts.tellHeldBack()
    },
    onError: () => {
      showToast({ message: 'Couldn’t save the expense', tone: 'warning' })
      drafts.tellHeldBack()
    },
  })
  const [amount, setAmount] = useState('')
  const [pickedId, setPickedId] = useState<number | null>(null)
  const [name, setName] = useState('')
  // The first category is chosen until the user picks another.
  const categoryId = pickedId ?? categories[0]?.id ?? null
  const isSaving = saveExpense.isPending || (saveExpense.isSuccess && saveExpense.data.status !== 'ask')
  const receiptCount = drafts.receipts.length + drafts.adding

  function save() {
    if (!drafts.startSaving()) return
    // The keyboard would cover the toast.
    Keyboard.dismiss()
    send({ amount: Number(amount), categoryId, isCategoryPicked: pickedId !== null, name, occurredAt: new Date() })
  }

  function answer(isSame: boolean) {
    if (!question || !drafts.startSaving()) return
    const { expense, recorded } = question
    // What comes now can take a while, and the form shows it.
    setQuestion(null)
    send(expense, { recorded, isSame })
  }

  function send(expense: TypedExpense, answered?: { recorded: RecordedMatch; isSame: boolean }) {
    saveExpense.mutate(
      { expense, answer: answered },
      // Not called once the user has left: they stay where they went.
      {
        onSuccess: (outcome) => {
          if (outcome.status === 'ask') return setQuestion({ expense, ...outcome })
          router.dismissTo('/')
        },
      }
    )
  }

  /** What is being saved is what was there when Save was tapped. */
  function whileOpen<T extends unknown[]>(act: (...args: T) => void) {
    return (...args: T) => {
      if (!drafts.form.isSaving()) act(...args)
    }
  }

  return (
    <>
      <ManualEntryView
        amount={amount}
        onAmountKey={whileOpen((key) => setAmount((current) => typeAmount(current, key)))}
        onPressAmount={() => Keyboard.dismiss()}
        now={now}
        categories={categories}
        categoryId={categoryId}
        onSelectCategory={whileOpen(setPickedId)}
        name={name}
        onChangeName={whileOpen(setName)}
        receipts={
          RECEIPTS_ON
            ? {
                receipts: drafts.receipts,
                adding: drafts.adding,
                onAdd: whileOpen(() => {
                  if (!canTapReceipts()) return
                  Keyboard.dismiss()
                  drafts.startAdding()
                  openAddSheet()
                }),
                onTakeOff: whileOpen((id) => {
                  if (canTapReceipts()) drafts.takeOff(id)
                }),
              }
            : undefined
        }
        isKeyboardShown={isKeyboardShown}
        isSaving={isSaving}
        savingOverlay={
          overlay && { note: overlay.waitingFor > 0 ? waitingForReceiptsNote(overlay.waitingFor) : undefined }
        }
        onBack={() => router.back()}
        onSave={save}
      />
      <ReceiptAddSheet {...sheetProps} />
      <SameExpenseSheet
        question={question && toQuestion(question, categories)}
        from='You typed'
        note={question ? noteOf(question.recorded, receiptCount) : undefined}
        onAnswer={(choice) => answer(choice === 'same')}
        onClose={() => setQuestion(null)}
      />
    </>
  )
}

function noteOf({ isDeleted, receiptCount }: RecordedMatch, added: number): string | undefined {
  return isDeleted ? receiptsNotKept(added) : receiptsThatFit({ recorded: receiptCount, added })
}

function toQuestion({ expense, recorded, typedAs }: OpenQuestion, categories: PickerCategory[]): SameExpenseQuestion {
  const { amount, occurredAt, categoryId, isCategoryPicked } = expense
  return {
    spend: {
      merchant: typedAs || UNKNOWN_MERCHANT,
      amount,
      date: occurredAt,
      category: categories.find(({ id }) => id === categoryId) ?? {
        id: null,
        name: 'Uncategorized',
        look: UNCATEGORIZED_LOOK,
      },
    },
    isCategoryPicked,
    recorded: {
      id: recorded.id,
      merchant: recorded.merchantName,
      category: recorded.category?.name ?? null,
      amount: recorded.amount,
      date: recorded.occurredAt,
      source: recorded.source,
      isDeleted: recorded.isDeleted,
    },
  }
}
