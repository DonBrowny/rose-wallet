// A lived-in month: 12 categories (the design's names, names from before the redesign, the user's own, and
// Other), expenses this month and last from SMS, by hand and from a statement, and a ₹60,000 budget.
// home-seeded.yaml asserts what this makes certain; change both together.
import { lastMonth, recent, thisMonth } from '../relative-date'
import type { Seed, SeedTransaction } from '../seed-types'

export const STANDARD_BUDGET = 60000

// Looks as the app gives them: a known name's icon on its own slot, a name it does not know its letter on the next
// free slot, Other neutral (its slot is not counted).
const categories = [
  { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
  { id: 2, name: 'Groceries', favorite: true, look: { icon: 'shopping-cart', slot: 1 } },
  { id: 3, name: 'Transportation', favorite: true, look: { icon: 'car', slot: 2 } },
  { id: 4, name: 'Vegetables', look: { icon: 'carrot', slot: 9 } },
  { id: 5, name: 'Shopping', look: { icon: 'shopping-bag', slot: 4 } },
  { id: 6, name: 'Utilities', look: { icon: 'zap', slot: 3 } },
  { id: 7, name: 'Health', look: { icon: 'heart-pulse', slot: 5 } },
  { id: 8, name: 'Entertainment', look: { icon: 'clapperboard', slot: 6 } },
  { id: 9, name: 'Rent & home', look: { icon: 'house', slot: 7 } },
  { id: 10, name: 'Pets', favorite: true, look: { icon: null, slot: 8 } },
  { id: 11, name: 'Gym', look: { icon: null, slot: 0 } },
  { id: 12, name: 'Other', look: { icon: null, slot: 1 } },
]

const merchants = [
  { id: 1, name: 'Swiggy', categoryId: 1 },
  { id: 2, name: 'Zomato', categoryId: 1 },
  { id: 3, name: 'Blue Tokai', categoryId: 1 },
  { id: 4, name: 'BigBasket', categoryId: 2 },
  { id: 5, name: 'Zepto', categoryId: 2 },
  { id: 6, name: 'Uber', categoryId: 3 },
  { id: 7, name: 'Indian Oil', categoryId: 3 },
  { id: 8, name: 'Fresh Farms', categoryId: 4 },
  { id: 9, name: 'Amazon', categoryId: 5 },
  { id: 10, name: 'BESCOM', categoryId: 6 },
  { id: 11, name: 'Apollo Pharmacy', categoryId: 7 },
  { id: 12, name: 'PVR Cinemas', categoryId: 8 },
  { id: 13, name: 'Sunrise Apartments', categoryId: 9 },
  { id: 14, name: 'Pet Planet', categoryId: 10 },
  { id: 15, name: 'Cult Fit', categoryId: 11 },
  { id: 16, name: 'Local Kirana' },
  { id: 17, name: 'Acme Payroll' },
  { id: 18, name: 'HDFC Credit Card' },
]

const HDFC = { bank: 'HDFC', account: '4821' }
const fromStatement = { source: 'statement' as const, statementId: 1, ...HDFC }

const transactions: SeedTransaction[] = [
  // This month, newest first: Home's five recent rows, in this order.
  { id: 1, amount: 486, merchantId: 1, categoryId: 1, at: recent(1), source: 'sms', ...HDFC },
  { id: 2, amount: 312, merchantId: 6, categoryId: 3, at: recent(2), source: 'manual' },
  { id: 3, amount: 1240, merchantId: 4, categoryId: 2, at: recent(3), ...fromStatement },
  { id: 4, amount: 899, merchantId: 14, categoryId: 10, at: recent(4), source: 'manual' },
  { id: 5, amount: 356, merchantId: 5, categoryId: 2, at: recent(5), source: 'sms', ...HDFC },
  // The rest of this month, before today.
  { id: 6, amount: 18000, merchantId: 13, categoryId: 9, at: thisMonth(1, '09:00'), ...fromStatement },
  { id: 7, amount: 1430, merchantId: 10, categoryId: 6, at: thisMonth(2, '11:20'), source: 'sms', ...HDFC },
  { id: 8, amount: 2500, merchantId: 15, categoryId: 11, at: thisMonth(3, '07:05'), source: 'manual' },
  { id: 9, amount: 2199, merchantId: 9, categoryId: 5, at: thisMonth(4, '21:40'), source: 'sms', ...HDFC },
  { id: 10, amount: 240, merchantId: 8, categoryId: 4, at: thisMonth(5, '08:15'), source: 'manual' },
  { id: 11, amount: 645, merchantId: 2, categoryId: 1, at: thisMonth(6, '20:30'), source: 'sms', ...HDFC },
  { id: 12, amount: 2000, merchantId: 7, categoryId: 3, at: thisMonth(7, '18:00'), ...fromStatement },
  { id: 13, amount: 780, merchantId: 11, categoryId: 7, at: thisMonth(8, '13:10'), source: 'sms', ...HDFC },
  { id: 14, amount: 650, merchantId: 12, categoryId: 8, at: thisMonth(9, '19:45'), source: 'manual' },
  { id: 15, amount: 420, merchantId: 3, categoryId: 1, at: thisMonth(10, '10:00'), source: 'sms', ...HDFC },
  { id: 16, amount: 530, merchantId: 1, categoryId: 1, at: thisMonth(11, '21:00'), ...fromStatement },
  { id: 17, amount: 150, merchantId: 16, categoryId: null, at: thisMonth(12, '17:30'), source: 'manual' },
  // This month, and not spending: income, a card bill paid from savings, and a deleted expense.
  { id: 18, amount: 85000, type: 'credit', merchantId: 17, categoryId: 12, at: thisMonth(1, '10:00'), source: 'sms' },
  { id: 19, amount: 12000, merchantId: 18, categoryId: 12, at: thisMonth(3, '12:00'), source: 'sms', isTransfer: true },
  { id: 20, amount: 999, merchantId: 1, categoryId: 1, at: thisMonth(4, '13:00'), source: 'manual', deleted: true },
  // Last month.
  { id: 21, amount: 18000, merchantId: 13, categoryId: 9, at: lastMonth(1, '09:00'), ...fromStatement },
  { id: 22, amount: 1385, merchantId: 10, categoryId: 6, at: lastMonth(3, '11:00'), source: 'sms', ...HDFC },
  { id: 23, amount: 2500, merchantId: 15, categoryId: 11, at: lastMonth(4, '07:00'), source: 'manual' },
  { id: 24, amount: 734, merchantId: 2, categoryId: 1, at: lastMonth(6, '20:15'), source: 'sms', ...HDFC },
  { id: 25, amount: 1890, merchantId: 4, categoryId: 2, at: lastMonth(9, '18:30'), ...fromStatement },
  { id: 26, amount: 3499, merchantId: 9, categoryId: 5, at: lastMonth(12, '22:00'), source: 'sms', ...HDFC },
  { id: 27, amount: 280, merchantId: 8, categoryId: 4, at: lastMonth(14, '08:00'), source: 'manual' },
  { id: 28, amount: 1150, merchantId: 14, categoryId: 10, at: lastMonth(17, '16:40'), source: 'manual' },
  { id: 29, amount: 2200, merchantId: 7, categoryId: 3, at: lastMonth(20, '09:30'), ...fromStatement },
  { id: 30, amount: 560, merchantId: 12, categoryId: 8, at: lastMonth(23, '21:10'), source: 'sms', ...HDFC },
  { id: 31, amount: 415, merchantId: 3, categoryId: 1, at: lastMonth(26, '10:20'), source: 'sms', ...HDFC },
  { id: 32, amount: 1100, merchantId: 11, categoryId: 7, at: lastMonth(28, '12:00'), source: 'manual' },
]

export const standard: Seed = {
  name: 'standard',
  description: '12 categories, 32 transactions this month and last (sms, manual, statement), ₹60,000 budget.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: STANDARD_BUDGET },
  data: {
    categories,
    merchants,
    statements: [
      {
        id: 1,
        templateId: 'hdfc-savings',
        templateName: 'HDFC savings',
        fileName: 'hdfc-statement.xlsx',
        ...HDFC,
      },
    ],
    transactions,
  },
}
