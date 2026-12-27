// What the flows about the SMS review start from (#207): an approved message format, and today's expenses that some
// of the messages of .maestro/sms/recorded-already.json may be. No merchant is one of the messages', so Rose learns
// them in the flow.
import { recent } from '../relative-date'
import type { Seed } from '../seed-types'

export const review: Seed = {
  name: 'review',
  description: 'A message format in use and one to review, 4 expenses of today and 3 deleted ones, for the SMS review.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Utilities', favorite: true, look: { icon: 'zap', slot: 3 } },
      { id: 3, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
      { id: 4, name: 'Other', look: { icon: null, slot: 1 } },
    ],
    merchants: [
      { id: 1, name: 'Chai with Ravi' },
      { id: 2, name: 'Team lunch' },
      { id: 3, name: 'Old gym pass' },
      { id: 4, name: 'Movie night' },
      { id: 5, name: 'Stationery' },
      { id: 6, name: 'Dinner' },
      { id: 7, name: 'Dinner with Asha' },
    ],
    transactions: [
      { id: 1, amount: 201, merchantId: 1, categoryId: 1, at: recent(1), source: 'manual' },
      { id: 2, amount: 202, merchantId: 2, categoryId: 1, at: recent(2), source: 'manual' },
      { id: 3, amount: 203, merchantId: 3, categoryId: 3, at: recent(3), source: 'manual', deleted: true },
      { id: 4, amount: 204, merchantId: 4, categoryId: 3, at: recent(4), source: 'manual', deleted: true },
      { id: 5, amount: 205, merchantId: 5, categoryId: 3, at: recent(5), source: 'sms' },
      // Typed, deleted, and typed again.
      { id: 6, amount: 208, merchantId: 6, categoryId: 1, at: recent(6), source: 'manual', deleted: true },
      { id: 7, amount: 208, merchantId: 7, categoryId: 1, at: recent(7), source: 'manual' },
    ],
    formats: [
      {
        id: 1,
        status: 'approved',
        template:
          'Rose Test Pay: Rs.<AMT> sent from A/C *0000 to <MERCHANT> on 01/12/26. Made-up message, no money moved.',
      },
      {
        id: 2,
        status: 'needs-review',
        template:
          'Rose Test Bill: Rs.<AMT> paid at <MERCHANT> on 01-12-26 with your demo card. Made-up message, no money moved.',
      },
    ],
  },
}
