import type { Expense } from '@/types/expense'
import { expenseTitle, isTitledByCategory, isTypedWithoutName } from './expense-title'

const expense = (source: Expense['source'], merchantName: string, categoryName = 'Food & dining') => ({
  source,
  merchantName,
  categoryName,
})

describe('expenseTitle', () => {
  it.each([
    ['a typed expense with a name', expense('manual', 'Chai'), 'Chai', false, false],
    ['a typed expense without one', expense('manual', 'Unknown'), 'Food & dining', true, true],
    ['a typed one with no category either', expense('manual', 'Unknown', 'Uncategorized'), 'Unknown', false, true],
    ['an SMS Rose could not read', expense('sms', 'Unknown'), 'Unknown', false, false],
    ['a statement line it could not read', expense('statement', 'Unknown'), 'Unknown', false, false],
    ['an SMS with a merchant', expense('sms', 'Swiggy'), 'Swiggy', false, false],
  ])('names %s', (_, row, title, isByCategory, isNameless) => {
    expect(expenseTitle(row)).toBe(title)
    expect(isTitledByCategory(row)).toBe(isByCategory)
    expect(isTypedWithoutName(row)).toBe(isNameless)
  })
})
