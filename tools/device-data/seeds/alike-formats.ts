// Two approved message formats of one bank's card spend that are alike but for a word, "spent on" and "spent using"
// (#276), for .maestro/sms/alike-formats.json. A message of "spent using" is more alike to the "spent on" format, whose
// template can't read it; the "spent using" format reads it. Demo Tiffin was always food, Demo Books always shopping.
// Made-up data only.
import { monthsAgo } from '../relative-date'
import type { Seed } from '../seed-types'

export const alikeFormats: Seed = {
  name: 'alike-formats',
  description: 'Two approved formats of a card spend, alike but for a word ("spent on", "spent using"), and two shops.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
      { id: 3, name: 'Other', look: { icon: null, slot: 1 } },
    ],
    merchants: [
      { id: 1, name: 'Demo Tiffin' },
      { id: 2, name: 'Demo Books' },
    ],
    transactions: [
      { id: 1, amount: 90, merchantId: 1, categoryId: 1, at: monthsAgo(2, 20), source: 'manual' },
      { id: 2, amount: 160, merchantId: 1, categoryId: 1, at: monthsAgo(3, 18), source: 'manual' },
      { id: 3, amount: 120, merchantId: 1, categoryId: 1, at: monthsAgo(4, 11), source: 'manual' },
      { id: 4, amount: 420, merchantId: 2, categoryId: 2, at: monthsAgo(2, 12), source: 'manual' },
      { id: 5, amount: 610, merchantId: 2, categoryId: 2, at: monthsAgo(3, 9), source: 'manual' },
      { id: 6, amount: 275, merchantId: 2, categoryId: 2, at: monthsAgo(4, 3), source: 'manual' },
    ],
    formats: [
      {
        id: 1,
        status: 'approved',
        template: 'DEMO Bank: Rs <AMT> spent on Card XX1234 at <MERCHANT> on 14-08-26. Avl Lmt Rs 49,520.00',
      },
      {
        id: 2,
        status: 'approved',
        // Taught on a message with a time: so a message of this wording without one is more alike to the other format.
        template: 'DEMO Bank: Rs <AMT> spent using Card XX1234 at <MERCHANT> on 14-08-26 10:30. Avl Lmt Rs 49,520.00',
      },
    ],
  },
}
