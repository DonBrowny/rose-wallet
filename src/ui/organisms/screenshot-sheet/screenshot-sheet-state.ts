import type { ReviewSpend, SameExpenseQuestion } from '@/types/review-spend'
import type { ReadScreenshot } from '@/types/screenshot'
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

/** Rose was sure, and added it (76). */
export interface AddedState {
  kind: 'added'
  amount: number
  merchant: string
  date: Date
  category: ScreenshotSheetCategory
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

/** The payment is in Rose already, and the screenshot is now with it (78). */
export interface AlreadyInRoseState {
  kind: 'already-in-rose'
  expense: {
    merchant: string
    amount: number
    date: Date
    look: CategoryLook
    /** What brought it. The sheet says so. */
    source: 'sms' | 'statement'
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
  recorded: SameExpenseQuestion['recorded']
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

/** The payment is no expense (81). Nothing is kept. */
export interface NothingToAddState {
  kind: 'nothing-to-add'
  reason: 'failed' | 'pending' | 'received'
  screenshot: ReadScreenshot
}

export type ScreenshotSheetState =
  ReadingState | AddedState | CheckState | AlreadyInRoseState | AlreadyRecordedState | NoAmountState | NothingToAddState
