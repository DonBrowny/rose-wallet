import type { Expense } from '@/types/expense'

/** The merchant name an expense has when it has no merchant. */
export const UNKNOWN_MERCHANT = 'Unknown'

type NamedExpense = Pick<Expense, 'source' | 'merchantName' | 'categoryName'>

/** The user typed the expense in and didn't say what it was. */
export function isTypedWithoutName(expense: Pick<Expense, 'source' | 'merchantName'>): boolean {
  return expense.source === 'manual' && expense.merchantName === UNKNOWN_MERCHANT
}

/** The expense goes by its category, so a line below the title must not name the category again. */
export function isTitledByCategory(expense: NamedExpense): boolean {
  return isTypedWithoutName(expense) && expense.categoryName !== 'Uncategorized'
}

/**
 * What an expense is called: its merchant, or the category of one typed in without a name. "Unknown" is left for
 * an SMS or statement whose merchant Rose couldn't read, and for a typed expense with no name and no category.
 */
export function expenseTitle(expense: NamedExpense): string {
  return isTitledByCategory(expense) ? expense.categoryName : expense.merchantName
}
