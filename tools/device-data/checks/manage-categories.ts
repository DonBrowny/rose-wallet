// After .maestro/screens/manage-categories-seeded.yaml (#123) on the standard seed: Gym became Climbing with the barbell
// on colour 5, Food & dining kept its name and took the pizza, Dairy was made with the drop, and Pets was deleted: its
// two expenses and Pet Planet moved to Other, and the Home strip lost it. No amount changed.
//   pnpm test:screens manage-categories-seeded
//   pnpm device:data check manage-categories
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, expectNone, type Check } from '../check-runner'
import { standard } from '../seeds/standard'

const FOOD = 1
const PETS = 10
const GYM = 11
const OTHER = 12
const PET_PLANET = 14

interface CategoryRow {
  id: number
  name: string
  icon: string | null
  slot: number
  favorite: number
}

export const manageCategories: Check = {
  name: 'manage-categories',
  description:
    'After manage-categories-seeded: Gym renamed and restyled, Food & dining restyled, Dairy made, Pets deleted.',
  setup: 'load standard, then run manage-categories-seeded.yaml',
  run: (db: DatabaseSync) => {
    const rows = db
      .prepare('SELECT id, name, icon, color_slot AS slot, is_favorite AS favorite FROM categories ORDER BY id')
      .all() as unknown as CategoryRow[]
    const expenses = db.prepare('SELECT id, category_id, amount FROM transactions ORDER BY id').all() as unknown as {
      id: number
      category_id: number | null
      amount: number
    }[]
    const links = db
      .prepare('SELECT merchant_id, category_id FROM merchant_category_groups ORDER BY merchant_id')
      .all() as unknown as { merchant_id: number; category_id: number }[]
    const data = typeof standard.data === 'function' ? standard.data(new Date()) : standard.data
    const seededIds = new Set(data.categories.map(({ id }) => id))
    const byId = (id: number) => rows.find((row) => row.id === id)

    return [
      expectNone(
        'Pets is gone',
        rows.filter((row) => row.id === PETS || row.name === 'Pets').map((row) => `${row.id} ${row.name}`)
      ),
      expectEqual('Gym is Climbing, with the barbell on colour 5, off the strip', byId(GYM), {
        id: GYM,
        name: 'Climbing',
        icon: 'dumbbell',
        slot: 4,
        favorite: 0,
      }),
      expectEqual('Food & dining kept its name and colour and took the pizza', byId(FOOD), {
        id: FOOD,
        name: 'Food & dining',
        icon: 'pizza',
        slot: 0,
        favorite: 1,
      }),
      // The slots then were each used once, Climbing's twice: the lowest, 0, was among the least used.
      expectEqual(
        'Dairy is new, with the drop on colour 1 (slot 0), off the strip',
        rows
          .filter((row) => !seededIds.has(row.id))
          .map(({ name, icon, slot, favorite }) => ({ name, icon, slot, favorite })),
        [{ name: 'Dairy', icon: 'droplet', slot: 0, favorite: 0 }]
      ),
      expectEqual(
        'the Home strip lost Pets',
        rows.filter((row) => row.favorite === 1).map((row) => row.name),
        ['Food & dining', 'Groceries', 'Transportation']
      ),
      expectEqual(
        'Pets’ expenses are in Other, every other expense keeps its category, and no amount changed',
        expenses.map(({ id, category_id, amount }) => ({ id, categoryId: category_id, amount })),
        data.transactions.map(({ id, categoryId, amount }) => ({
          id,
          categoryId: categoryId === PETS ? OTHER : (categoryId ?? null),
          amount,
        }))
      ),
      expectEqual(
        'Pet Planet files new expenses under Other',
        links.find((link) => link.merchant_id === PET_PLANET)?.category_id,
        OTHER
      ),
    ]
  },
}
