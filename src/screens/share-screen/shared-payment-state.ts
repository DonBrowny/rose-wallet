import type { ReadScreenshot } from '@/types/screenshot'
import type { RecordedPayment } from '@/types/shared-payment'
import type {
  AlreadyInRoseState,
  AlreadyRecordedState,
  ScreenshotSheetCategory,
  ScreenshotSheetState,
} from '@/ui/organisms/screenshot-sheet/screenshot-sheet-state'
import { UNCATEGORIZED_LOOK } from '@/utils/category/category-look'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { categoryIdOf, chipsOf, findMerchant, type PaymentFacts, type PaymentForm } from './payment-form'
import type { JoinedExpense, SharedPaymentView } from './use-shared-payment'

const UNCATEGORIZED = 'Uncategorized'

/** What the sheet is given for what the screen knows. */
export function sheetStateOf(
  view: SharedPaymentView,
  facts: PaymentFacts | null,
  current: PaymentForm | null
): ScreenshotSheetState {
  // What was added is what was saved, whatever was typed since.
  const form = view.kind === 'added' ? view.form : current
  if (view.kind === 'nothing-to-add' && (view.reason === 'no-payment' || view.reason === 'unreadable')) {
    return { kind: view.kind, reason: view.reason }
  }
  if (view.kind === 'reading' || !facts || !form) return { kind: 'reading' }

  const { payment, merchants, now } = facts
  const { date } = payment
  const screenshot = screenshotOf(facts)
  const known = findMerchant(merchants, form.merchant)
  const merchant = known?.name || form.merchant.trim()

  switch (view.kind) {
    case 'nothing-to-add':
      return { kind: view.kind, reason: view.reason as 'failed', screenshot: onlyStatus(screenshot) }
    case 'no-amount':
      return {
        kind: view.kind,
        amount: form.amount,
        merchant: merchant || null,
        date,
        category: categoryOf(facts, categoryIdOf(facts, form), form.pickedId === null && reasonOf(facts, form)),
        screenshot,
      }
    case 'check':
      return {
        kind: view.kind,
        amount: form.amount,
        isEditingAmount: view.isEditingAmount,
        merchant: form.merchant,
        isNewMerchant: known === null && merchantLookupKey(form.merchant) !== null,
        date,
        categories: chipsOf(facts, form),
        categoryId: categoryIdOf(facts, form),
        screenshot,
      }
    case 'already-recorded': {
      const category = facts.categories.find(({ id }) => id === categoryIdOf(facts, form))
      return {
        kind: view.kind,
        spend: {
          merchant: merchant || UNKNOWN_MERCHANT,
          amount: Number(form.amount),
          date,
          category: category ?? { id: null, name: UNCATEGORIZED, look: UNCATEGORIZED_LOOK },
        },
        isCategoryPicked: form.pickedId !== null,
        recorded: questionOf(view.recorded),
      }
    }
    case 'added':
      return {
        kind: view.kind,
        amount: Number(form.amount),
        merchant: merchant || UNKNOWN_MERCHANT,
        date: date ?? now,
        category: categoryOf(facts, view.categoryId, view.isUsual && reasonOf(facts, form)) ?? {
          name: UNCATEGORIZED,
          look: UNCATEGORIZED_LOOK,
        },
        nameOffer: view.nameOffer && {
          merchant: view.nameOffer.merchantName,
          readName: view.nameOffer.read,
          status: view.nameOffer.status,
        },
        screenshot,
      }
    case 'already-in-rose':
      return {
        kind: view.kind,
        expense: { ...expenseOf(view.recorded), hadScreenshot: view.saved === null },
        now,
        screenshot,
      }
  }
}

function screenshotOf({ image, payment: { crop, marks, reading } }: PaymentFacts): ReadScreenshot {
  return { image, crop, marks, reading }
}

/** The words that say why nothing is added are what counts there. */
function onlyStatus(screenshot: ReadScreenshot): ReadScreenshot {
  return { ...screenshot, marks: { status: screenshot.marks.status } }
}

/** Why Rose chose the category: the user did for the merchant, in Settings, or its past expenses. */
function reasonOf({ merchants }: PaymentFacts, form: PaymentForm): string | undefined {
  const known = findMerchant(merchants, form.merchant)
  if (!known) return undefined
  return typeof known.setting === 'object' ? 'Your choice for this merchant' : 'Your usual for this merchant'
}

function categoryOf(
  { categories }: PaymentFacts,
  id: number | null,
  reason: string | false | undefined
): ScreenshotSheetCategory | null {
  const category = categories.find((each) => each.id === id)
  return category ? { name: category.name, look: category.look, reason: reason || undefined } : null
}

function questionOf(recorded: RecordedPayment): AlreadyRecordedState['recorded'] {
  const { id, merchantName, category, amount, occurredAt, source, isDeleted, hasScreenshot } = recorded
  return {
    id,
    merchant: merchantName,
    category: category?.name ?? null,
    amount,
    date: occurredAt,
    source,
    isDeleted,
    hasScreenshot,
  }
}

function expenseOf({ merchantName, amount, occurredAt, source, look }: JoinedExpense): AlreadyInRoseState['expense'] {
  return {
    merchant: merchantName ?? UNKNOWN_MERCHANT,
    amount,
    date: occurredAt,
    look,
    source: source === 'email' ? 'sms' : source,
  }
}
