// Six months of spending for History, with the totals of the design's screen 09 (April and July over the ₹60,000
// budget there: the second and the fifth month here), and this month's categories of its screen 07.
// categories-history-seeded.yaml asserts what this makes certain; change both together.
import { monthsAgo, recent, thisMonth } from '../relative-date'
import type { Seed, SeedTransaction } from '../seed-types'

export const SIX_MONTHS_BUDGET = 60000

const categories = [
  { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
  { id: 2, name: 'Groceries', favorite: true, look: { icon: 'shopping-cart', slot: 1 } },
  { id: 3, name: 'Transport', favorite: true, look: { icon: 'car', slot: 2 } },
  { id: 4, name: 'Bills', favorite: true, look: { icon: 'receipt', slot: 3 } },
  { id: 5, name: 'Rent & home', look: { icon: 'house', slot: 7 } },
  { id: 6, name: 'Pets', look: { icon: null, slot: 8 } },
  { id: 7, name: 'Other', look: { icon: null, slot: 1 } },
]

const merchants = [
  { id: 1, name: 'Swiggy', categoryId: 1 },
  { id: 2, name: 'BigBasket', categoryId: 2 },
  { id: 3, name: 'Uber', categoryId: 3 },
  { id: 4, name: 'Airtel', categoryId: 4 },
  { id: 5, name: 'Sunrise Apartments', categoryId: 5 },
  { id: 6, name: 'Pet Planet', categoryId: 6 },
  { id: 7, name: 'Local Kirana' },
  { id: 8, name: 'Acme Payroll' },
  { id: 9, name: 'HDFC Credit Card' },
]

const RENT = 25000

/** A past month: the rent, then the rest of `total` at BigBasket. */
function pastMonth(months: number, total: number): SeedTransaction[] {
  return [
    { id: 100 + months, amount: RENT, merchantId: 5, categoryId: 5, at: monthsAgo(months, 1), source: 'manual' },
    { id: 200 + months, amount: total - RENT, merchantId: 2, categoryId: 2, at: monthsAgo(months, 31), source: 'sms' },
  ]
}

const transactions: SeedTransaction[] = [
  // This month: ₹38,420 in six groups, one of them with no category.
  { id: 1, amount: 480, merchantId: 1, categoryId: 1, at: recent(1), source: 'sms' },
  { id: 2, amount: RENT, merchantId: 5, categoryId: 5, at: thisMonth(1, '09:00'), source: 'manual' },
  { id: 3, amount: 6340, merchantId: 2, categoryId: 2, at: thisMonth(2, '10:00'), source: 'sms' },
  { id: 4, amount: 2499.5, merchantId: 4, categoryId: 4, at: thisMonth(3, '11:00'), source: 'sms' },
  { id: 5, amount: 2100.5, merchantId: 7, categoryId: null, at: thisMonth(4, '12:00'), source: 'manual' },
  { id: 6, amount: 1520, merchantId: 1, categoryId: 1, at: thisMonth(5, '13:00'), source: 'sms' },
  { id: 7, amount: 480, merchantId: 6, categoryId: 6, at: thisMonth(6, '14:00'), source: 'manual' },
  // This month and last, and not spending: income, a card bill paid from savings, and a deleted expense.
  { id: 8, amount: 85000, type: 'credit', merchantId: 8, categoryId: 7, at: thisMonth(1, '10:00'), source: 'sms' },
  { id: 9, amount: 12000, merchantId: 9, categoryId: 7, at: thisMonth(3, '12:00'), source: 'sms', isTransfer: true },
  { id: 10, amount: 999, merchantId: 1, categoryId: 1, at: thisMonth(4, '13:00'), source: 'manual', deleted: true },
  { id: 11, amount: 85000, type: 'credit', merchantId: 8, categoryId: 7, at: monthsAgo(1, 1), source: 'sms' },
  { id: 12, amount: 12000, merchantId: 9, categoryId: 7, at: monthsAgo(1, 3), source: 'sms', isTransfer: true },
  { id: 13, amount: 999, merchantId: 1, categoryId: 1, at: monthsAgo(1, 4), source: 'manual', deleted: true },
  ...pastMonth(1, 63120),
  ...pastMonth(2, 58750),
  ...pastMonth(3, 49300),
  ...pastMonth(4, 61840),
  ...pastMonth(5, 54200),
  // Older than History goes.
  ...pastMonth(6, 99000),
]

export const sixMonths: Seed = {
  name: 'six-months',
  description: 'Six months of spending for History, two of them over the ₹60,000 budget, and 6 category groups.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: SIX_MONTHS_BUDGET },
  data: { categories, merchants, transactions },
}
