// pace-under, pace-on and pace-ahead: this month's spending is worked out when the seed is loaded, with the app's
// pace model, so Home's pace pill shows that state on any day from the 4th to the second-to-last. On days 1 to 3
// the month is fresh, and on the last day nothing below the budget is ahead: the loader says what to expect.
import { monthDays } from '@/utils/date/month-days'
import { expectedPace, pacePillText, paceSpend, type PaceTarget } from '../pace-target'
import { lastMonth, recent, thisMonth, type RelativeDate } from '../relative-date'
import type { Seed, SeedData, SeedTransaction } from '../seed-types'

export const PACE_BUDGET = 60000

const categories = [
  { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
  { id: 2, name: 'Groceries', favorite: true, look: { icon: 'shopping-cart', slot: 1 } },
  { id: 3, name: 'Transport', favorite: true, look: { icon: 'car', slot: 2 } },
  { id: 4, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
  { id: 5, name: 'Other', look: { icon: null, slot: 3 } },
]

const merchants = [
  { id: 1, name: 'Swiggy', categoryId: 1 },
  { id: 2, name: 'BigBasket', categoryId: 2 },
  { id: 3, name: 'Uber', categoryId: 3 },
  { id: 4, name: 'Amazon', categoryId: 4 },
  { id: 5, name: 'Zepto', categoryId: 2 },
]

// This month's spending is cut into these parts: [share of the total, merchant, category, when].
const PARTS: [number, number, number, RelativeDate][] = [
  [0.04, 1, 1, recent(1)],
  [0.18, 2, 2, thisMonth(2, '10:00')],
  [0.12, 3, 3, thisMonth(5, '09:00')],
  [0.3, 4, 4, thisMonth(9, '20:00')],
  [0.16, 5, 2, thisMonth(14, '18:00')],
]

/** Whole-rupee parts that add up to `total` exactly: the last part takes what rounding left. */
export function splitAmount(total: number, shares: readonly number[]): number[] {
  const sum = shares.reduce((a, b) => a + b, 0)
  const parts = shares.map((share) => Math.floor((total * share) / sum))
  parts[parts.length - 1] += total - parts.reduce((a, b) => a + b, 0)
  return parts
}

function paceData(target: PaceTarget, now: Date): SeedData {
  const total = paceSpend(target, PACE_BUDGET, monthDays(now))
  const amounts = splitAmount(
    total,
    PARTS.map(([share]) => share)
  )
  const transactions = PARTS.map(([, merchantId, categoryId, at], index): SeedTransaction => ({
    id: index + 1,
    amount: amounts[index],
    merchantId,
    categoryId,
    at,
    source: index % 2 ? 'manual' : 'sms',
  })).filter((txn) => txn.amount > 0)
  // Last month does not count towards the pace: it is there so the history is not empty.
  transactions.push(
    { id: 10, amount: 2400, merchantId: 4, categoryId: 4, at: lastMonth(10, '19:00'), source: 'manual' },
    { id: 11, amount: 780, merchantId: 1, categoryId: 1, at: lastMonth(20, '21:00'), source: 'sms' }
  )
  return { categories, merchants, transactions }
}

function paceSeed(target: PaceTarget): Seed {
  return {
    name: `pace-${target}`,
    description: `This month's spending puts Home's pace pill on "${target}" (days 4 to the second-to-last).`,
    settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: PACE_BUDGET },
    data: (now) => paceData(target, now),
    expectation: (now) => {
      const days = monthDays(now)
      const spent = paceSpend(target, PACE_BUDGET, days)
      const state = expectedPace(spent, PACE_BUDGET, days)
      const message = `Day ${days.day} of ${days.daysInMonth}, ₹${spent.toLocaleString('en-IN')} spent: Home's pace pill says "${pacePillText(spent, PACE_BUDGET, days)}" (${state}).`
      return state === target
        ? { message }
        : {
            message,
            skip: `today the seed gives "${state}", not "${target}" (it works from day 4 to the second-to-last)`,
          }
    },
  }
}

export const paceUnder = paceSeed('under')
export const paceOn = paceSeed('on')
export const paceAhead = paceSeed('ahead')
