// Onboarding done, home strip categories chosen, a budget, and no expenses yet.
import type { Seed } from '../seed-types'

export const empty: Seed = {
  name: 'empty',
  description: 'Past onboarding: 4 home strip categories and a ₹60,000 budget, no expenses.',
  settings: { onboardingCompleted: true, gettingStartedSeen: true, monthlyBudget: 60000 },
  data: {
    categories: [
      { id: 1, name: 'Food & dining', favorite: true, look: { icon: 'utensils', slot: 0 } },
      { id: 2, name: 'Groceries', favorite: true, look: { icon: 'shopping-cart', slot: 1 } },
      { id: 3, name: 'Transport', favorite: true, look: { icon: 'car', slot: 2 } },
      { id: 4, name: 'Shopping', favorite: true, look: { icon: 'shopping-bag', slot: 4 } },
    ],
    merchants: [],
    transactions: [],
  },
}
