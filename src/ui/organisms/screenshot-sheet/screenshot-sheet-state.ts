import type { ReviewSpend, SameExpenseQuestion } from '@/types/review-spend'
import type { ReadScreenshot } from '@/types/screenshot'
import type { SourceKey } from '@/theme/expense-tokens'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import type { CategoryLook } from '@/utils/category/category-look'

/** The category an expense gets, and why: "Your usual for this merchant". */
export interface ScreenshotSheetCategory {
  name: string
  look: CategoryLook
  reason?: string
}

/** Rose is still reading (75). */
export interface ReadingState {
  kind: 'reading'
}

/**
 * Whether Rose remembers a name. `open`: it asks. `changed`: the user said yes, and nothing was remembered, because what
 * was asked does not hold any more: the name is another merchant's by now, say.
 */
export type NameOfferStatus = 'open' | 'remembered' | 'changed'

/** The user typed the merchant over the name on the receipt: Rose offers to do so itself the next time. */
export interface ScreenshotNameOffer {
  merchant: string
  /** As it is on the receipt. */
  readName: string
  status: NameOfferStatus
}

/** Rose was sure, or the user checked it, and it is added (76). */
export interface AddedState {
  kind: 'added'
  amount: number
  merchant: string
  date: Date
  category: ScreenshotSheetCategory
  nameOffer?: ScreenshotNameOffer | null
  screenshot: ReadScreenshot
}

/** Rose is not sure: the user checks, and adds it (77). */
export interface CheckState {
  kind: 'check'
  /** As typed: "1245.5", "" for none (typeAmount). Add is off without one. */
  amount: string
  /** The amount is a field to type in: the pencil was tapped. */
  isEditingAmount?: boolean
  /** "" when there is none. */
  merchant: string
  /** Rose does not know the merchant yet. */
  isNewMerchant?: boolean
  /** Null when it could not be read. The sheet says that the expense gets today's date, so save it with that. */
  date: Date | null
  /** The few most likely, with the chosen one among them. "All categories" opens the rest. */
  categories: PickerCategory[]
  /** Null adds it Uncategorized. */
  categoryId: number | null
  screenshot: ReadScreenshot
}

/** The payment is in Rose already (78). The screenshot is now with it, unless it has one. */
export interface AlreadyInRoseState {
  kind: 'already-in-rose'
  expense: {
    merchant: string
    amount: number
    date: Date
    look: CategoryLook
    /** What brought it. The sheet says so. */
    source: SourceKey
    /** It had a screenshot, so nothing changed, and there is nothing to undo. */
    hadScreenshot?: boolean
  }
  /** The time now: the expense's date is "Today" by it. */
  now: Date
  screenshot: ReadScreenshot
}

/** It may be an expense in Rose, or one the user deleted (79). */
export interface AlreadyRecordedState {
  kind: 'already-recorded'
  /** Its date is null when it could not be read: a payment can match by its reference alone. */
  spend: Pick<ReviewSpend, 'merchant' | 'amount' | 'category'> & { date: Date | null }
  isCategoryPicked: boolean
  recorded: SameExpenseQuestion['recorded'] & {
    /** It keeps that one, so "Same expense" changes nothing. */
    hasScreenshot?: boolean
  }
}

/** All but the amount was read (80). */
export interface NoAmountState {
  kind: 'no-amount'
  /** As typed, "" for none. Add is off without one. */
  amount: string
  /** Null when that could not be read either. */
  merchant: string | null
  /** Null when it could not be read, as in CheckState. */
  date: Date | null
  /** Null when Rose has none for it. */
  category: ScreenshotSheetCategory | null
  screenshot: ReadScreenshot
}

/** There is no expense in it (81). Nothing is kept. Without a payment there is nothing to show, and nothing to add anyway. */
export type NothingToAddState = { kind: 'nothing-to-add' } & (
  | { reason: 'failed' | 'pending' | 'received'; screenshot: ReadScreenshot }
  | { reason: 'no-payment' | 'unreadable'; screenshot?: undefined }
)

export type ScreenshotSheetState =
  ReadingState | AddedState | CheckState | AlreadyInRoseState | AlreadyRecordedState | NoAmountState | NothingToAddState
