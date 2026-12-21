import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'

/** A spend read from a message, as the SMS review shows it. */
export interface ReviewSpend {
  id: number
  merchant: string
  amount: number
  date: Date
  sender: string
  message: string
  /** What it will be filed under. The id is null for Other while the user has no such category yet. */
  category: Omit<PickerCategory, 'id'> & { id: number | null }
}
