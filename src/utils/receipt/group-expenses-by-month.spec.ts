import { RECEIPT_EXPENSES } from '@/gallery/sample-receipts'
import { groupExpensesByMonth } from './group-expenses-by-month'

it('puts the expenses under their month with its year, in the order they come', () => {
  expect(
    groupExpensesByMonth(RECEIPT_EXPENSES).map(({ title, expenses }) => [title, expenses.map(({ id }) => id)])
  ).toEqual([
    ['December 2026', [11, 12]],
    ['September 2026', [13]],
    ['March 2026', [14]],
    ['November 2025', [15]],
  ])
})

it('keeps the same month of two years apart', () => {
  const [expense] = RECEIPT_EXPENSES
  const years = [2026, 2025].map((year) => ({ ...expense, occurredAt: new Date(year, 11, 12) }))
  expect(groupExpensesByMonth(years).map(({ key }) => key)).toEqual(['2026-12', '2025-12'])
})

it('has no month without an expense', () => {
  expect(groupExpensesByMonth([])).toEqual([])
})
