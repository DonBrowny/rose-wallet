// The #104 migration case: categories as they were before migration 0007 (no icon, no color_slot), with names
// the app knows, old names, the user's own and Other. Loaded at 0006, the app then runs 0007 and the
// category-look app migration; `check category-looks` checks the result.
import { thisMonth } from '../relative-date'
import type { Seed, SeedTransaction } from '../seed-types'

/** The last migration before 0007, which added the look columns. */
export const BEFORE_CATEGORY_LOOKS = '0006_stiff_rafael_vega'

export const LEGACY_CATEGORIES = [
  { id: 1, name: 'Pets' },
  { id: 2, name: 'Dairy' },
  { id: 3, name: 'Food', favorite: true },
  { id: 4, name: 'Transportation', favorite: true },
  { id: 5, name: 'Food & dining' },
  { id: 6, name: 'Groceries', favorite: true },
  { id: 7, name: 'Utilities' },
  { id: 8, name: 'Gym' },
  { id: 9, name: 'Shopping' },
  { id: 10, name: 'Vegetables', favorite: true },
  { id: 11, name: 'Kids' },
  { id: 12, name: 'Other' },
]

const CATEGORY_OF_EACH_EXPENSE = [3, 5, 4, 6, 1, 2, 7, 8, 9, 12]

export const LEGACY_TRANSACTIONS: SeedTransaction[] = CATEGORY_OF_EACH_EXPENSE.map((categoryId, index) => ({
  id: index + 1,
  amount: 100 * (index + 1) + 50,
  merchantId: index + 1,
  categoryId,
  at: thisMonth(index + 1, '12:00'),
  source: index % 2 ? 'manual' : 'sms',
}))

export const legacyCategories: Seed = {
  name: 'legacy-categories',
  description: `12 categories without a look and 10 expenses, at ${BEFORE_CATEGORY_LOOKS} (before 0007).`,
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  defaultAt: BEFORE_CATEGORY_LOOKS,
  data: {
    categories: LEGACY_CATEGORIES,
    merchants: LEGACY_TRANSACTIONS.map((txn) => ({ id: txn.merchantId, name: `Shop ${txn.merchantId}` })),
    transactions: LEGACY_TRANSACTIONS,
  },
}
