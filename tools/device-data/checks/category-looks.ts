// The #104 migration on the phone: categories from before 0007 get a look, and nothing else changes.
//   pnpm device:data load legacy-categories     (at 0006; the app then runs 0007 and the category-look migration)
//   pnpm device:data check category-looks
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, expectNone, type Check } from '../check-runner'
import { lastAppliedMigration, readJournal } from '../migrations'
import { LEGACY_CATEGORIES, LEGACY_TRANSACTIONS } from '../seeds/legacy-categories'

/** The icon key each category should get. null: its letter (a name the app does not know) or Other's neutral look. */
export const EXPECTED_ICONS: Record<number, string | null> = {
  1: null, // Pets: letter
  2: null, // Dairy: letter
  3: 'utensils', // Food
  4: 'car', // Transportation
  5: 'utensils', // Food & dining
  6: 'shopping-cart', // Groceries
  7: 'zap', // Utilities
  8: null, // Gym: letter
  9: 'shopping-bag', // Shopping
  10: 'carrot', // Vegetables
  11: null, // Kids: letter
  12: null, // Other: neutral
}

const SLOT_COUNT = 10

interface CategoryRow {
  id: number
  name: string
  icon: string | null
  color_slot: number | null
}

function isOther(name: string): boolean {
  return name.trim().toLowerCase() === 'other'
}

export const categoryLooks: Check = {
  name: 'category-looks',
  description: 'After 0007 and the category-look migration, every category has a look and nothing else changed.',
  setup: 'load legacy-categories (at 0006)',
  run: (db: DatabaseSync) => {
    const rows = db
      .prepare('SELECT id, name, icon, color_slot FROM categories ORDER BY id')
      .all() as unknown as CategoryRow[]
    const expenses = db.prepare('SELECT id, category_id FROM transactions ORDER BY id').all() as unknown as {
      id: number
      category_id: number | null
    }[]
    const journal = readJournal()

    const counts = new Array<number>(SLOT_COUNT).fill(0)
    for (const row of rows) {
      if (!isOther(row.name) && row.color_slot !== null && row.color_slot >= 0) counts[row.color_slot % SLOT_COUNT] += 1
    }
    const shared = counts.flatMap((count, slot) => (count > 1 ? [slot] : []))
    const free = counts.flatMap((count, slot) => (count === 0 ? [slot] : []))

    return [
      expectEqual('every migration applied', lastAppliedMigration(db), journal[journal.length - 1].when),
      expectEqual(
        'same category ids and names',
        rows.map(({ id, name }) => ({ id, name })),
        LEGACY_CATEGORIES.map(({ id, name }) => ({ id, name }))
      ),
      expectNone(
        'every category has a slot (0 to 9, not -1)',
        rows
          .filter((row) => row.color_slot === null || row.color_slot < 0 || row.color_slot >= SLOT_COUNT)
          .map((row) => `${row.id} ${row.name}: slot ${row.color_slot}`)
      ),
      expectEqual(
        'icons (null is the letter, or Other)',
        rows.map(({ id, name, icon }) => ({ id, name, icon })),
        rows.map(({ id, name }) => ({ id, name, icon: EXPECTED_ICONS[id] ?? null }))
      ),
      expectNone(
        'no two categories share a slot while one is free (Other not counted)',
        shared.length && free.length ? [`shared slots ${shared.join(', ')} while ${free.join(', ')} free`] : []
      ),
      expectEqual(
        'every expense keeps its category',
        expenses.map(({ id, category_id }) => ({ id, categoryId: category_id })),
        LEGACY_TRANSACTIONS.map(({ id, categoryId }) => ({ id, categoryId }))
      ),
    ]
  },
}
