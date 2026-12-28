// What a scan needs to find a payment that Rose already has (#233): an expense that a shared screenshot brought, with the
// reference of two of the messages of .maestro/sms/known-payment.json, and one whose money came back, by a third message.
// The images are left out: the scan doesn't need them.
import { monthsAgo, recent } from '../relative-date'
import type { Seed } from '../seed-types'

export const KNOWN_REFERENCE = '500000000233'

export const knownPayment: Seed = {
  name: 'known-payment',
  description:
    'An approved message format, two payments of today from screenshots, with their references, and an older one.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
      { id: 3, name: 'Other', look: { icon: null, slot: 1 } },
    ],
    merchants: [
      { id: 1, name: 'Demo Grocer' },
      { id: 2, name: 'Demo Books' },
      { id: 3, name: 'Demo Florist' },
    ],
    transactions: [
      {
        id: 1,
        amount: 345,
        merchantId: 1,
        categoryId: 2,
        at: recent(1),
        source: 'screenshot',
        reference: KNOWN_REFERENCE,
      },
      {
        id: 2,
        amount: 212,
        merchantId: 3,
        categoryId: 2,
        at: recent(2),
        source: 'screenshot',
        reference: '500000000234',
      },
      { id: 3, amount: 610, merchantId: 2, categoryId: 2, at: monthsAgo(2, 5), source: 'manual' },
    ],
    formats: [
      {
        id: 1,
        status: 'approved',
        template:
          'Rose Test UPI: Rs.<AMT> sent from A/C *0000 to <MERCHANT> on 01/12/26. UPI Ref 000000000009. Made-up message, no money moved.',
      },
    ],
  },
}
