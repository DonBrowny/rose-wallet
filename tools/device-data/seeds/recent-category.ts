// What Rose needs to learn a category from a merchant's recent expenses (#284), for .maestro/sms/recent-category.json:
// the format of sure-spends, approved, and Demo Bakery, whose last five expenses are Food, Food, Shopping, Food and
// Shopping, all in the last 180 days, with one more under Shopping two years ago. So a scan files a new amount there
// under Food, which the rules before #284 never did, and the ₹450 it once spent on shopping waits.
import { monthsAgo } from '../relative-date'
import type { Seed } from '../seed-types'
import { sureSpends } from './sure-spends'

const FOOD = 1
const SHOPPING = 3
export const BAKERY = 1

const base = typeof sureSpends.data === 'function' ? sureSpends.data(new Date()) : sureSpends.data

export const recentCategory: Seed = {
  name: 'recent-category',
  description:
    'An approved message format, and a bakery whose recent expenses are mostly food, one of them ₹450 shopping.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: base.categories,
    merchants: [{ id: BAKERY, name: 'Demo Bakery' }],
    transactions: [
      // The newest first. monthsAgo(4, 5) is at most 155 days ago.
      { id: 1, amount: 120, merchantId: BAKERY, categoryId: FOOD, at: monthsAgo(1, 20), source: 'manual' },
      { id: 2, amount: 95, merchantId: BAKERY, categoryId: FOOD, at: monthsAgo(1, 8), source: 'manual' },
      { id: 3, amount: 450, merchantId: BAKERY, categoryId: SHOPPING, at: monthsAgo(2, 15), source: 'manual' },
      { id: 4, amount: 160, merchantId: BAKERY, categoryId: FOOD, at: monthsAgo(3, 10), source: 'manual' },
      { id: 5, amount: 300, merchantId: BAKERY, categoryId: SHOPPING, at: monthsAgo(4, 5), source: 'manual' },
      { id: 6, amount: 999, merchantId: BAKERY, categoryId: SHOPPING, at: monthsAgo(25, 10), source: 'manual' },
    ],
    formats: base.formats,
  },
}
