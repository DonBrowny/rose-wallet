import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'

/** A spend read from a message, as the SMS review shows it. */
export interface ReviewSpend {
  id: number
  /** The merchant's own name when Rose knows it, else the name in the message. */
  merchant: string
  amount: number
  date: Date
  sender: string
  message: string
  /** What it will be filed under. The id is null for Other while the user has no such category yet. */
  category: Omit<PickerCategory, 'id'> & { id: number | null }
}

/** A merchant Rose knows that a spend's merchant looks like. */
export interface MerchantLikeness {
  name: string
  /** The user said it is the same merchant. */
  confirmed: boolean
}

/** What the user says to "Same as Swiggy?". `unsure` takes a "same" back. */
export type MerchantAnswer = 'same' | 'different' | 'unsure'

/** More waiting spends of the merchant the user just added one of, to add together. */
export interface MoreSpendsOffer {
  /** The spend the user added. */
  id: number
  merchant: string
  count: number
  total: number
  /** Set when only spends of this amount are offered: the merchant is used for several things. */
  amount?: number
  category: ReviewSpend['category']
  /** The newest of them, newest first. */
  latest: Pick<ReviewSpend, 'id' | 'date' | 'amount'>[]
  /** Its place in the list: how many of the waiting spends come before it. */
  position: number
}
