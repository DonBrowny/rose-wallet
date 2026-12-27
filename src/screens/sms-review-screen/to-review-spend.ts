import type { QueuedSpend } from '@/services/sms-parsing/review-queue'
import type { KnownMerchants } from '@/services/transaction-ingest/known-merchants'
import type { ReviewSpend } from '@/types/review-spend'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { OTHER_LOOK } from '@/utils/category/category-look'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'

const OTHER = 'Other'

/** The merchant with the name in the spend's message. `merchants` is undefined until they are read. */
export function knownMerchant({ merchantRaw }: QueuedSpend, merchants: KnownMerchants | undefined) {
  const key = merchantLookupKey(merchantRaw)
  return (key && merchants?.find(key)) || null
}

interface SpendContext {
  merchant: { name: string; categoryId: number | null } | null
  categories: readonly PickerCategory[]
  /** The category the user picked for it. */
  pickedId?: number
}

/** A spend as the review shows it: under its merchant's own name, and the category it starts from. */
export function toReviewSpend(txn: QueuedSpend, { merchant, categories, pickedId }: SpendContext): ReviewSpend {
  const categoryId = pickedId ?? txn.guessId ?? merchant?.categoryId
  return {
    id: txn.smsId,
    merchant: merchant?.name || txn.merchantRaw || UNKNOWN_MERCHANT,
    amount: txn.amount,
    date: new Date(txn.date),
    sender: txn.sender,
    message: txn.body,
    category: categories.find(({ id }) => id === categoryId) ??
      categories.find(({ name }) => name === OTHER) ?? { id: null, name: OTHER, look: OTHER_LOOK },
  }
}
