// Merchants to set, rename and combine in Settings › Merchants (#205), and an approved format, so that a scan of
// .maestro/sms/merchants.json shows what was set. Demo Bistro is two merchants, and Demo Nursery has another name that
// is not its own. Nothing is spent this month, so Home shows what a scan adds.
import { monthsAgo } from '../relative-date'
import type { Seed, SeedTransaction } from '../seed-types'
import { sureSpends } from './sure-spends'

const FOOD = 1
const SHOPPING = 3

export const FLORIST = 1
export const CANTEEN = 2
export const BISTRO = 3
export const BISTRO_EXPRESS = 4
export const NURSERY = 5

const base = typeof sureSpends.data === 'function' ? sureSpends.data(new Date()) : sureSpends.data

function expenses(merchantId: number, categoryId: number, amounts: number[]): Omit<SeedTransaction, 'id'>[] {
  return amounts.map((amount, index) => ({
    amount,
    merchantId,
    categoryId,
    at: monthsAgo(2 + index, 4 + merchantId),
    source: 'manual',
  }))
}

export const merchants: Seed = {
  name: 'merchants',
  description: 'Five merchants to set, rename and combine, 12 expenses of earlier months, and an approved format.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: base.categories,
    merchants: [
      { id: FLORIST, name: 'Demo Florist' },
      { id: CANTEEN, name: 'Demo Canteen' },
      { id: BISTRO, name: 'Demo Bistro' },
      // Filed under Food by hand each time: the category an older version kept for it, which is not the user's choice.
      { id: BISTRO_EXPRESS, name: 'DEMO BISTRO EXPRESS', categoryId: FOOD },
      { id: NURSERY, name: 'Demo Nursery', otherNames: ['demo plants'] },
      // Left by an older version: not a merchant.
      { id: 6, name: 'Unknown' },
    ],
    transactions: [
      ...expenses(FLORIST, SHOPPING, [420]),
      ...expenses(CANTEEN, FOOD, [80, 95, 60]),
      ...expenses(BISTRO, FOOD, [310, 450, 275]),
      ...expenses(BISTRO_EXPRESS, FOOD, [190, 210]),
      ...expenses(NURSERY, SHOPPING, [150, 320, 99]),
    ].map((expense, index) => ({ ...expense, id: index + 1 })),
    formats: base.formats,
  },
}
