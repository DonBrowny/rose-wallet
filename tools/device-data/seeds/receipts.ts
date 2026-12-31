// Expenses for Settings › Receipts (#257), in four months, one of them long out of History, and one of a day to come. A seed
// can't hold a receipt: the flows make them with rosewallet://dev/make-receipts.
import { monthsAgo, recent, thisMonth } from '../relative-date'
import type { Seed, SeedTransaction } from '../seed-types'

const settings = { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 }
const categories = [
  { id: 1, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
  { id: 2, name: 'Health', favorite: true, look: { icon: 'heart-pulse', slot: 5 } },
  { id: 3, name: 'Rent & home', favorite: true, look: { icon: 'house', slot: 7 } },
  { id: 4, name: 'Other', look: { icon: null, slot: 1 } },
]
const merchants = [
  { id: 1, name: 'Demo Electronics' },
  { id: 2, name: 'Demo Pharmacy' },
  { id: 3, name: 'Demo Furniture' },
]

export const receipts: Seed = {
  name: 'receipts',
  description: '8 expenses in four months, one of two years ago and one of next year, for the list of receipts.',
  settings,
  data: {
    categories,
    merchants,
    transactions: [
      { id: 1, amount: 5539, merchantId: 1, categoryId: 1, at: recent(1), source: 'manual' },
      { id: 2, amount: 1280, merchantId: 2, categoryId: 2, at: recent(2), source: 'sms' },
      { id: 3, amount: 310, merchantId: 2, categoryId: 2, at: thisMonth(3), source: 'manual' },
      // Two on one day.
      { id: 4, amount: 18499, merchantId: 3, categoryId: 3, at: monthsAgo(2, 21, '18:00'), source: 'manual' },
      { id: 5, amount: 640, merchantId: 1, categoryId: 1, at: monthsAgo(2, 21, '10:00'), source: 'sms' },
      { id: 6, amount: 6200, merchantId: 3, categoryId: 3, at: monthsAgo(4, 3), source: 'manual' },
      { id: 7, amount: 45990, merchantId: 1, categoryId: 1, at: monthsAgo(24, 16), source: 'manual' },
      { id: 8, amount: 2750, merchantId: 1, categoryId: 1, at: monthsAgo(-12, 5), source: 'manual' },
    ],
  },
}

const MANY = 300
const FIRST_OF_MANY = 101

/** Ten in each month, the newest first: the last one is the oldest. */
function many(): SeedTransaction[] {
  return Array.from({ length: MANY }, (_, index) => ({
    id: FIRST_OF_MANY + index,
    amount: 1000 + index,
    merchantId: 1 + (index % 3),
    categoryId: 1 + (index % 3),
    at: monthsAgo(1 + Math.floor(index / 10), 28 - (index % 10) * 2),
    source: 'manual' as const,
  }))
}

export const manyReceipts: Seed = {
  name: 'many-receipts',
  description: '300 expenses over 30 months, for a long list of receipts.',
  settings,
  data: { categories, merchants, transactions: many() },
}
