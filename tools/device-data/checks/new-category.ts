// After .maestro/screens/new-category-seeded.yaml (#122, #124) on the standard seed: Dairy, Pet care (from the search)
// and Coffee were made from pickers, each once, by its letter on the next free colour slot and off the Home strip.
// "PETS" made no second Pets. Swiggy's ₹486 ended in Pet care; nothing else moved.
//   pnpm test:screens new-category-seeded
//   pnpm device:data check new-category
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'
import { standard } from '../seeds/standard'

const SWIGGY_486 = 1

/**
 * The three made by the flow, in order. The seed uses every slot once and slot 0 twice (Food & dining and Gym; Other
 * does not count), so Dairy takes the lowest slot used once, 1, Pet care the next, 2, and Coffee 3.
 */
export const NEW_CATEGORIES = [
  { name: 'Dairy', icon: null, slot: 1, favorite: 0 },
  { name: 'Pet care', icon: null, slot: 2, favorite: 0 },
  { name: 'Coffee', icon: null, slot: 3, favorite: 0 },
]

export const newCategory: Check = {
  name: 'new-category',
  description:
    'After new-category-seeded: Dairy, Pet care and Coffee made once each, by letter, off the strip; no second Pets.',
  setup: 'load standard, then run new-category-seeded.yaml',
  run: (db: DatabaseSync) => {
    const rows = db
      .prepare('SELECT id, name, icon, color_slot AS slot, is_favorite AS favorite FROM categories ORDER BY id')
      .all() as unknown as { id: number; name: string; icon: string | null; slot: number; favorite: number }[]
    const expenses = db.prepare('SELECT id, category_id FROM transactions ORDER BY id').all() as unknown as {
      id: number
      category_id: number | null
    }[]
    const data = typeof standard.data === 'function' ? standard.data(new Date()) : standard.data
    const seededIds = new Set(data.categories.map(({ id }) => id))
    const named = (name: string) => rows.filter((row) => row.name.toLowerCase() === name.toLowerCase()).length
    const petCare = rows.find((row) => row.name === 'Pet care')

    return [
      expectEqual(
        'Dairy, Pet care and Coffee are new, by letter on the next free slots, off the Home strip',
        rows
          .filter((row) => !seededIds.has(row.id))
          .map(({ name, icon, slot, favorite }) => ({ name, icon, slot, favorite })),
        NEW_CATEGORIES
      ),
      expectEqual(
        'one category of each name, whatever its capitals',
        ['Pets', 'Dairy', 'Pet care', 'Coffee', 'Groceries'].map(named),
        [1, 1, 1, 1, 1]
      ),
      expectEqual(
        'the Home strip is as seeded',
        rows.filter((row) => row.favorite === 1).map((row) => row.name),
        data.categories.filter((category) => category.favorite).map((category) => category.name)
      ),
      expectEqual(
        'Swiggy’s ₹486 is in Pet care, and every other expense keeps its category',
        expenses.map(({ id, category_id }) => ({ id, categoryId: category_id })),
        data.transactions.map(({ id, categoryId }) => ({
          id,
          categoryId: id === SWIGGY_486 ? (petCare?.id ?? -1) : (categoryId ?? null),
        }))
      ),
    ]
  },
}
