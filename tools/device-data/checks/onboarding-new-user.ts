// What onboarding saves for a new user (#114), after .maestro/screens/onboarding.yaml:
//   pnpm device:data load fresh-install, the flow, then pnpm device:data check onboarding-new-user
// The design's ten, each with its own icon and colour, Pets added by the flow, and the four it chose on the Home strip.
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'

export const ONBOARDING_TEN = [
  { name: 'Food & dining', icon: 'utensils', slot: 0 },
  { name: 'Groceries', icon: 'shopping-cart', slot: 1 },
  { name: 'Transport', icon: 'car', slot: 2 },
  { name: 'Bills', icon: 'receipt', slot: 3 },
  { name: 'Shopping', icon: 'shopping-bag', slot: 4 },
  { name: 'Health', icon: 'heart-pulse', slot: 5 },
  { name: 'Entertainment', icon: 'clapperboard', slot: 6 },
  { name: 'Rent & home', icon: 'house', slot: 7 },
  { name: 'Gifts', icon: 'gift', slot: 8 },
  { name: 'Learning', icon: 'book-open', slot: 9 },
]

/** Added with "Add your own" (#122): its letter, on the slot used least (all ten are taken once), so the first. */
export const ONBOARDING_ADDED = { name: 'Pets', icon: null, slot: 0 }

/** The Home strip onboarding.yaml leaves: the first four with Bills swapped for Health, then Health for Pets. */
export const ONBOARDING_STRIP = ['Food & dining', 'Groceries', 'Transport', 'Pets']

export const onboardingNewUser: Check = {
  name: 'onboarding-new-user',
  description: 'After onboarding on a new install: the ten categories and Pets with their looks, four on the strip.',
  setup: 'load fresh-install, then run .maestro/screens/onboarding.yaml',
  run: (db: DatabaseSync) => {
    const rows = db
      .prepare('SELECT name, icon, color_slot AS slot, is_favorite AS favorite FROM categories ORDER BY id')
      .all() as unknown as { name: string; icon: string | null; slot: number; favorite: number }[]
    const expenses = db.prepare('SELECT count(*) AS n FROM transactions').get() as { n: number }

    return [
      expectEqual(
        'the ten and Pets, in order, each with its icon or letter and colour',
        rows.map(({ name, icon, slot }) => ({ name, icon, slot })),
        [...ONBOARDING_TEN, ONBOARDING_ADDED]
      ),
      expectEqual(
        'the four chosen on the Home strip',
        rows.filter((row) => row.favorite === 1).map((row) => row.name),
        ONBOARDING_STRIP
      ),
      expectEqual('no expenses', expenses.n, 0),
    ]
  },
}
