// What a shared payment screenshot can meet (#220), for the flows of .maestro/screens/shared-*.yaml. The receipts are
// those of .maestro/files/screenshots, which have fixed dates, and those of rosewallet://dev/receipt, which are of today:
// - Meenakshi Sundaram has past expenses, all in one category: Rose is sure of rose-test-gpay-person.png.
// - An SMS brought the payment of rose-test-gpay-business.png: the same reference and amount, a bank and no account.
// - ₹480 was typed in today, and ₹260 too, and deleted.
import { monthsAgo, recent } from '../relative-date'
import type { Seed } from '../seed-types'

export const sharedPayments: Seed = {
  name: 'shared-payments',
  description: 'A merchant with past expenses, one with a UPI reference, and one typed today, for shared screenshots.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Rent & home', favorite: true, look: { icon: 'house', slot: 7 } },
      { id: 3, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
      { id: 4, name: 'Pets', look: { icon: null, slot: 5 } },
      { id: 5, name: 'Other', look: { icon: null, slot: 1 } },
    ],
    merchants: [
      { id: 1, name: 'Meenakshi Sundaram' },
      { id: 2, name: 'Book House' },
      { id: 3, name: 'Dog food' },
      { id: 4, name: 'Old toys' },
    ],
    transactions: [
      { id: 1, amount: 480, merchantId: 3, categoryId: 4, at: recent(1), source: 'manual' },
      { id: 2, amount: 260, merchantId: 4, categoryId: 4, at: recent(2), source: 'manual', deleted: true },
      {
        id: 3,
        amount: 45,
        merchantId: 2,
        categoryId: 3,
        at: monthsAgo(4, 9),
        source: 'sms',
        bank: 'Axis Bank',
        reference: '609226619285',
      },
      { id: 4, amount: 900, merchantId: 1, categoryId: 2, at: monthsAgo(5, 3), source: 'manual' },
      { id: 5, amount: 850, merchantId: 1, categoryId: 2, at: monthsAgo(6, 3), source: 'manual' },
      { id: 6, amount: 900, merchantId: 1, categoryId: 2, at: monthsAgo(7, 3), source: 'manual' },
    ],
  },
}
