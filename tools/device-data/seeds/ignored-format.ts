// An approved message format of one bank's UPI payment and an ignored one of its transfer to the user's own account,
// alike but for "own a/c" (#279), for .maestro/sms/ignored-format.json. Before #279 the ignored format held back every
// message that was alike to it, the payments of the approved format too. Demo Tiffin was always food. Made-up data only.
import { monthsAgo } from '../relative-date'
import type { Seed } from '../seed-types'

export const ignoredFormat: Seed = {
  name: 'ignored-format',
  description: 'An approved format of a UPI payment and an ignored one of a transfer to an own account, alike (#279).',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
      { id: 3, name: 'Other', look: { icon: null, slot: 1 } },
    ],
    merchants: [{ id: 1, name: 'Demo Tiffin' }],
    transactions: [
      { id: 1, amount: 90, merchantId: 1, categoryId: 1, at: monthsAgo(2, 20), source: 'manual' },
      { id: 2, amount: 160, merchantId: 1, categoryId: 1, at: monthsAgo(3, 18), source: 'manual' },
      { id: 3, amount: 120, merchantId: 1, categoryId: 1, at: monthsAgo(4, 11), source: 'manual' },
    ],
    formats: [
      {
        id: 1,
        status: 'approved',
        template: 'DEMO Bank: Rs.<AMT> debited from a/c XX0000 on 14-08-26 to <MERCHANT> by UPI. Ref 612345678901',
      },
      {
        id: 2,
        status: 'rejected',
        template:
          'DEMO Bank: Rs.<AMT> debited from a/c XX0000 on 14-08-26 to own a/c <MERCHANT> by UPI. Ref 612345678901',
      },
    ],
  },
}
