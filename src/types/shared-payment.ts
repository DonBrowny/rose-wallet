import type { TransactionSource } from '@/db/schema'
import type { CategoryLookSource } from '@/utils/category/category-look'

/** A payment read from a shared screenshot, as it would be saved: with what the user typed over it. */
export interface SharedPayment {
  amount: number
  /** Today when the date could not be read. */
  occurredAt: Date
  /** As the receipt or the user names it. Blank for none. */
  merchantName: string
  /** In the form of `transactions.ref_number`. */
  reference: string | null
  bank: string | null
  account: string | null
}

/** The transaction in Rose that a shared payment is, or may be. */
export interface RecordedPayment {
  id: number
  /** `same`: its reference, amount and direction. `maybe`: for the user to say. */
  kind: 'same' | 'maybe'
  /** The user deleted it: always `maybe`. */
  isDeleted: boolean
  /** One that can still be read. */
  hasScreenshot: boolean
  amount: number
  occurredAt: Date
  source: TransactionSource
  /** Null when it has none. */
  merchantName: string | null
  /** Null when it has none. */
  category: CategoryLookSource | null
}
