// A message format whose merchant stands right beside the date, as in ICICI's UPI debit (#275), for
// .maestro/sms/merchant-beside-date.json: the format is approved, and Demo Tiffin was always food. Made-up data only.
import { monthsAgo } from '../relative-date'
import type { Seed } from '../seed-types'

export const merchantBesideDate: Seed = {
  name: 'merchant-beside-date',
  description: "An approved format whose merchant stands beside the date (ICICI's UPI debit), and a food place.",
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
        // Taught on a message of 9 May: the date changes in every other one, right before the merchant.
        template:
          'ICICI Bank Acct XX000 debited for Rs <AMT> on 09-May-26; <MERCHANT> credited. UPI:600000000001. Call 18002662 for dispute. SMS BLOCK 000 to 5676700.',
      },
    ],
  },
}
