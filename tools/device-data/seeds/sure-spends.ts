// What Rose needs to be sure about some spends of .maestro/sms/sure-spends.json (#204): their format is approved, and
// two merchants have past expenses. Demo Tiffin was always food. Demo Wallet is used for shopping, but pays the same
// bill each month. Nothing is spent this month, so Home shows what a scan adds, and ₹0 once it is taken back.
import { monthsAgo } from '../relative-date'
import type { Seed } from '../seed-types'

export const sureSpends: Seed = {
  name: 'sure-spends',
  description: 'An approved message format, and 7 expenses of earlier months at a wallet and a food place.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Utilities', favorite: true, look: { icon: 'zap', slot: 3 } },
      { id: 3, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
      { id: 4, name: 'Other', look: { icon: null, slot: 1 } },
    ],
    merchants: [
      { id: 1, name: 'Demo Tiffin' },
      { id: 2, name: 'Demo Wallet' },
    ],
    transactions: [
      { id: 1, amount: 90, merchantId: 1, categoryId: 1, at: monthsAgo(2, 20), source: 'manual' },
      { id: 2, amount: 799, merchantId: 2, categoryId: 2, at: monthsAgo(2, 5), source: 'manual' },
      { id: 3, amount: 1250, merchantId: 2, categoryId: 3, at: monthsAgo(2, 3), source: 'manual' },
      { id: 4, amount: 160, merchantId: 1, categoryId: 1, at: monthsAgo(3, 18), source: 'manual' },
      { id: 5, amount: 799, merchantId: 2, categoryId: 2, at: monthsAgo(3, 5), source: 'manual' },
      { id: 6, amount: 340, merchantId: 2, categoryId: 3, at: monthsAgo(3, 2), source: 'manual' },
      { id: 7, amount: 120, merchantId: 1, categoryId: 1, at: monthsAgo(4, 11), source: 'manual' },
    ],
    formats: [
      {
        id: 1,
        status: 'approved',
        template:
          'Rose Test Pay: Rs.<AMT> sent from A/C *0000 to <MERCHANT> on 01/12/26. Ref 000000000001. Made-up message, no money moved.',
      },
    ],
  },
}
