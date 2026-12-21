// After .maestro/screens/recategorise-seeded.yaml (#108) on the standard seed: Swiggy's ₹486 moved to Groceries with the
// switch off, then again with "Also use for all expenses from Swiggy" on. Every Swiggy expense is in Groceries,
// Groceries is Swiggy's only category (the one its next SMS gets), and nothing else moved.
//   pnpm test:screens recategorise-seeded
//   pnpm device:data check recategorise-merchant
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'
import { standard } from '../seeds/standard'

export const SWIGGY = 1
export const GROCERIES = 2

export const recategoriseMerchant: Check = {
  name: 'recategorise-merchant',
  description: 'After recategorise-seeded: every Swiggy expense and its new ones are in Groceries; nothing else moved.',
  setup: 'load standard, then run recategorise-seeded.yaml',
  run: (db: DatabaseSync) => {
    const links = db
      .prepare('SELECT merchant_id, category_id FROM merchant_category_groups WHERE merchant_id = ?')
      .all(SWIGGY) as unknown as { merchant_id: number; category_id: number }[]
    const rows = db.prepare('SELECT id, merchant_id, category_id FROM transactions ORDER BY id').all() as unknown as {
      id: number
      merchant_id: number | null
      category_id: number | null
    }[]
    // The standard seed's data does not depend on the day: its ids and categories are the same at any load.
    const data = typeof standard.data === 'function' ? standard.data(new Date()) : standard.data
    const seeded = data.transactions

    return [
      expectEqual(
        'Groceries is Swiggy’s only category',
        links.map((link) => link.category_id),
        [GROCERIES]
      ),
      expectEqual(
        'every Swiggy expense is in Groceries',
        rows
          .filter((row) => row.merchant_id === SWIGGY)
          .map(({ id, category_id }) => ({ id, categoryId: category_id })),
        seeded.filter((t) => t.merchantId === SWIGGY).map(({ id }) => ({ id, categoryId: GROCERIES }))
      ),
      expectEqual(
        'every other expense keeps its category',
        rows
          .filter((row) => row.merchant_id !== SWIGGY)
          .map(({ id, category_id }) => ({ id, categoryId: category_id })),
        seeded
          .filter((t) => t.merchantId !== SWIGGY)
          .map(({ id, categoryId }) => ({ id, categoryId: categoryId ?? null }))
      ),
    ]
  },
}
