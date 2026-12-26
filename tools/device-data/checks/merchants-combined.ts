// After .maestro/screens/merchants-seeded.yaml (#205) on the merchants seed: every seeded expense is there, in its own
// category, the two bistros are one merchant with both names, and each setting and name is as the flow left it.
//   pnpm test:screens merchants-seeded
//   pnpm device:data check merchants-combined
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'
import { seedData } from '../seed-types'
import { BISTRO, BISTRO_EXPRESS, CANTEEN, FLORIST, merchants, NURSERY } from '../seeds/merchants'

export const merchantsCombined: Check = {
  name: 'merchants-combined',
  description: 'After merchants-seeded: no expense lost or refiled, one bistro with both names, and the settings kept.',
  setup: 'load merchants, then run merchants-seeded.yaml',
  run: (db: DatabaseSync) => {
    const rows = (sql: string) =>
      db
        .prepare(sql)
        .all()
        .map((row) => Object.values(row))
    const seeded = seedData(merchants, new Date()).transactions

    return [
      expectEqual(
        'the merchants that are left, with what was set for each',
        rows('SELECT id, name, always_ask, chosen_category_id FROM merchants ORDER BY id'),
        [
          [FLORIST, 'Flower shop', 0, 2],
          [CANTEEN, 'Demo Canteen', 1, null],
          [BISTRO, 'Lunch place', 0, null],
          [NURSERY, 'Demo Nursery', 0, null],
          [6, 'Unknown', 0, null],
        ]
      ),
      expectEqual(
        'their other names',
        rows('SELECT alias_key, merchant_id FROM merchant_aliases ORDER BY merchant_id, alias_key'),
        [
          ['demo florist', FLORIST],
          ['demo bistro', BISTRO],
          ['demo bistro express', BISTRO],
        ]
      ),
      expectEqual(
        'the removed name is remembered',
        rows('SELECT alias_key, merchant_id FROM merchant_alias_rejections'),
        [['demo plants', NURSERY]]
      ),
      expectEqual(
        'every seeded expense is there, in its own category, and nothing the scan added',
        rows('SELECT id, amount, merchant_id, category_id FROM transactions ORDER BY id'),
        seeded.map(({ id, amount, merchantId, categoryId }) => [
          id,
          amount,
          merchantId === BISTRO_EXPRESS ? BISTRO : merchantId,
          categoryId,
        ])
      ),
    ]
  },
}
