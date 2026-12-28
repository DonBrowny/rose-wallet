import type { PaymentImage } from '@/services/shared-payment/judge-shared-payment'
import type { FoundMerchant, KnownMerchants } from '@/services/transaction-ingest/known-merchants'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { recentCategories } from '@/utils/category/category-search'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'

/** What was read, and what Rose knew then. */
export interface PaymentFacts extends PaymentImage {
  now: Date
  merchants: KnownMerchants
  categories: PickerCategory[]
}

/** What the user can change before a shared payment is added. */
export interface PaymentForm {
  /** As typed: "1245.5", "" for none. */
  amount: string
  merchant: string
  /** The one the form started with: under Rose's own name for it when Rose knows it. */
  firstMerchant: string
  /** The category Rose would start from, for that merchant. */
  guessId: number | null
  pickedId: number | null
  /** The categories in view. */
  chipIds: number[]
}

const CHIPS = 4

export function startForm({ payment, merchants, categories }: PaymentFacts, guessId: number | null): PaymentForm {
  const known = findMerchant(merchants, payment.merchant ?? '')
  const merchant = known?.name || (payment.merchant ?? '')
  const startId = guessId ?? known?.categoryId ?? null
  return {
    amount: payment.amount === null ? '' : String(payment.amount),
    merchant,
    firstMerchant: merchant,
    guessId: startId,
    pickedId: null,
    chipIds: recentCategories(categories, startId, CHIPS).map(({ id }) => id),
  }
}

export function findMerchant(merchants: KnownMerchants, name: string): FoundMerchant | null {
  const key = merchantLookupKey(name)
  return key ? merchants.find(key) : null
}

/** The category it is filed under: the one the user picked, else the one Rose suggests for the merchant in the form. */
export function categoryIdOf({ merchants }: PaymentFacts, form: PaymentForm): number | null {
  if (form.pickedId !== null) return form.pickedId
  if (form.merchant === form.firstMerchant) return form.guessId
  return findMerchant(merchants, form.merchant)?.categoryId ?? null
}

/** The categories to pick from, the chosen one among them: one from the full list, or of another merchant, comes first. */
export function chipsOf(facts: PaymentFacts, form: PaymentForm): PickerCategory[] {
  const chosenId = categoryIdOf(facts, form)
  const ids =
    chosenId === null || form.chipIds.includes(chosenId) ? form.chipIds : [chosenId, ...form.chipIds].slice(0, CHIPS)
  return ids.flatMap((id) => facts.categories.find((category) => category.id === id) ?? [])
}
