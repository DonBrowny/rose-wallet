/** This many past expenses of a merchant with the same amount, all in one category, make Rose sure of it. */
export const SURE_SAME_AMOUNT = 2

/** This many past expenses of a merchant, whatever they cost, all in one category, make Rose sure of it. */
export const SURE_SAME_MERCHANT = 3

/** The recent expenses of a merchant are those of today and of this many days before it. */
export const RECENT_DAYS = 180

/** The newest this many of the recent expenses are looked at (#284). */
export const RECENT_LOOKED_AT = 5

/** This many of them in one category, the newest among them, make Rose sure of it. */
export const SURE_RECENT = 3

/** What the user wants for a merchant: learned from past expenses, never without asking, or always one category. */
export type MerchantCategorySetting = 'automatic' | 'always-ask' | { categoryId: number }

export interface PastExpense {
  /** Orders two expenses of one moment: the higher is the newer. */
  id: number
  amount: number
  /** The category it has now. */
  categoryId: number | null
  /** When it was spent, not when it was added: an imported old statement is not recent. Null is never recent. */
  occurredAt: Date | null
}

export interface SureCategoryInput {
  amount: number
  setting: MerchantCategorySetting
  /** The merchant's expenses so far. */
  past: readonly PastExpense[]
  /** Other says nothing about what a spend is for, so it is never learned from past expenses. */
  otherCategoryId: number | null
  /** What "recent" is counted back from. */
  now: Date
}

/**
 * The category Rose files a spend under without asking, or null to ask. The first rule that applies decides: what the
 * user set for the merchant, then its past expenses of the same amount (a bill paid from a payment wallet), then all of
 * its past expenses, then its recent ones (recentCategory), unless a past expense of this amount is in another category.
 */
export function sureCategory({ amount, setting, past, otherCategoryId, now }: SureCategoryInput): number | null {
  if (setting === 'always-ask') return null
  if (setting !== 'automatic') return setting.categoryId

  const sameAmount = past.filter((expense) => toPaise(expense.amount) === toPaise(amount))
  const learned = onlyCategory(sameAmount, SURE_SAME_AMOUNT) ?? onlyCategory(past, SURE_SAME_MERCHANT)
  if (learned !== null) return learned === otherCategoryId ? null : learned

  const recent = recentCategory(past, now, otherCategoryId)
  // However old: a wallet that is mostly shopping must not take the phone bill with it.
  return sameAmount.every((expense) => expense.categoryId === recent) ? recent : null
}

/** Whether sureCategory gives the merchant's spends a category whatever they cost, not only for one amount. */
export function isSureOfAnyAmount(input: Omit<SureCategoryInput, 'amount'>): boolean {
  if (input.setting !== 'automatic') return input.setting !== 'always-ask'
  return anyAmountCategory(input) !== null
}

/**
 * The category sureCategory gives the spend of a merchant on Automatic when none of its past expenses had that amount,
 * or null. A spend of an amount that one had can get another, or none (sureCategory).
 */
export function anyAmountCategory({
  past,
  otherCategoryId,
  now,
}: Pick<SureCategoryInput, 'past' | 'otherCategoryId' | 'now'>): number | null {
  const all = onlyCategory(past, SURE_SAME_MERCHANT)
  if (all !== null) return all === otherCategoryId ? null : all
  return recentCategory(past, now, otherCategoryId)
}

/**
 * The category of the newest of the merchant's last RECENT_LOOKED_AT expenses of the last RECENT_DAYS days, when at
 * least SURE_RECENT of those are in it. An expense dated after today is not among them. Other and no category are never learned, and count among them. The newest has
 * to be in it, so Rose asks again once the user has moved what it filed: older ones never outvote a correction, and
 * what Rose adds does not become its own proof. `past` can be in any order.
 */
export function recentCategory(past: readonly PastExpense[], now: Date, otherCategoryId: number | null): number | null {
  const since = recentSince(now).getTime()
  const until = recentUntil(now).getTime()
  const recent = past
    .filter(({ occurredAt }) => occurredAt !== null && occurredAt.getTime() >= since && occurredAt.getTime() < until)
    .sort(newestFirst)
    .slice(0, RECENT_LOOKED_AT)
  if (recent.length < SURE_RECENT) return null
  const [{ categoryId }] = recent
  if (categoryId === null || categoryId === otherCategoryId) return null
  return recent.filter((expense) => expense.categoryId === categoryId).length >= SURE_RECENT ? categoryId : null
}

/** The first moment that is recent: the start of the day RECENT_DAYS days before today, in the phone's time zone. */
export function recentSince(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - RECENT_DAYS)
}

/**
 * The first moment that is not recent: the start of tomorrow. An expense dated later (a statement's date read the wrong
 * way round) is not of the last RECENT_DAYS days, and never outvotes the user's correction as the newest.
 */
export function recentUntil(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
}

/** The newest first: by when it was spent, then by id. One with no date is the oldest. */
export function newestFirst(a: PastExpense, b: PastExpense): number {
  const at = (expense: PastExpense) => expense.occurredAt?.getTime() ?? Number.NEGATIVE_INFINITY
  return at(b) - at(a) || b.id - a.id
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
