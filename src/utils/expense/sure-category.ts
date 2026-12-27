/** This many past expenses of a merchant with the same amount, all in one category, make Rose sure of it. */
export const SURE_SAME_AMOUNT = 2

/** This many past expenses of a merchant, whatever they cost, all in one category, make Rose sure of it. */
export const SURE_SAME_MERCHANT = 3

/** What the user wants for a merchant: learned from past expenses, never without asking, or always one category. */
export type MerchantCategorySetting = 'automatic' | 'always-ask' | { categoryId: number }

export interface PastExpense {
  amount: number
  /** The category it has now. */
  categoryId: number | null
}

export interface SureCategoryInput {
  amount: number
  setting: MerchantCategorySetting
  /** The merchant's expenses so far. */
  past: readonly PastExpense[]
  /** Other says nothing about what a spend is for, so it is never learned from past expenses. */
  otherCategoryId: number | null
}

/**
 * The category Rose files a spend under without asking, or null to ask. The first rule that applies decides: what the
 * user set for the merchant, then its past expenses of the same amount (a bill paid from a payment wallet), then all of
 * its past expenses.
 */
export function sureCategory({ amount, setting, past, otherCategoryId }: SureCategoryInput): number | null {
  if (setting === 'always-ask') return null
  if (setting !== 'automatic') return setting.categoryId

  const sameAmount = past.filter((expense) => toPaise(expense.amount) === toPaise(amount))
  const learned = onlyCategory(sameAmount, SURE_SAME_AMOUNT) ?? onlyCategory(past, SURE_SAME_MERCHANT)
  return learned === otherCategoryId ? null : learned
}

/** Whether sureCategory gives the merchant's spends a category whatever they cost, not only for one amount. */
export function isSureOfAnyAmount({ setting, past, otherCategoryId }: Omit<SureCategoryInput, 'amount'>): boolean {
  if (setting !== 'automatic') return setting !== 'always-ask'
  const learned = onlyCategory(past, SURE_SAME_MERCHANT)
  return learned !== null && learned !== otherCategoryId
}

/** The one category of all these expenses, when there are at least `atLeast`. */
function onlyCategory(expenses: readonly PastExpense[], atLeast: number): number | null {
  if (expenses.length < atLeast) return null
  const [{ categoryId }] = expenses
  return expenses.every((expense) => expense.categoryId === categoryId) ? categoryId : null
}

function toPaise(amount: number): number {
  return Math.round(amount * 100)
}
