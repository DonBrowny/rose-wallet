// Expenses that a payment screenshot brought, beside others (#221). A seed can't hold the image: the flows keep one with
// the dev screen rosewallet://dev/keep-screenshot. The references are of each kind, as the database stores them.
import { lastMonth, recent } from '../relative-date'
import type { Seed } from '../seed-types'

const HDFC = { bank: 'HDFC', account: '4821' }

export const screenshots: Seed = {
  name: 'screenshots',
  description: '4 expenses today and 1 last month, two of them from a screenshot, with UPI and NEFT references.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Rent & home', favorite: true, look: { icon: 'house', slot: 7 } },
      { id: 3, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
      { id: 4, name: 'Other', look: { icon: null, slot: 1 } },
    ],
    merchants: [
      { id: 1, name: 'Meenakshi Sundaram' },
      { id: 2, name: 'Sunrise Apartments' },
      { id: 3, name: 'Demo Books' },
      { id: 4, name: 'Swiggy' },
    ],
    statements: [
      {
        id: 1,
        templateId: 'hdfc-savings',
        templateName: 'HDFC savings',
        fileName: 'hdfc-statement.xlsx',
        ...HDFC,
      },
    ],
    transactions: [
      // Its reference starts with a 0, which the database leaves out.
      {
        id: 1,
        amount: 1375,
        merchantId: 1,
        categoryId: 1,
        at: recent(1),
        source: 'screenshot',
        reference: '41234567890',
        ...HDFC,
      },
      {
        id: 2,
        amount: 18000,
        merchantId: 2,
        categoryId: 2,
        at: recent(2),
        source: 'statement',
        statementId: 1,
        reference: 'EXMPN24096000001',
        ...HDFC,
      },
      { id: 3, amount: 240, merchantId: 4, categoryId: 1, at: recent(3), source: 'manual', reference: '412345678902' },
      { id: 4, amount: 640, merchantId: 3, categoryId: 3, at: recent(4), source: 'manual' },
      { id: 5, amount: 725, merchantId: 3, categoryId: 3, at: lastMonth(12), source: 'screenshot' },
    ],
  },
}
