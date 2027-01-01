// After the app started on the money-in-formats seed (#270): each format has the direction of its template, the user's
// statuses and review times stay as they were, and the formats of money in are kept.
//   pnpm test:screens message-formats-money-in
//   pnpm device:data check format-directions
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'

export const formatDirections: Check = {
  name: 'format-directions',
  description: 'After the app started on money-in-formats: formats of money in are money in, with their status kept.',
  setup: 'load money-in-formats, then run message-formats-money-in.yaml',
  run: (db: DatabaseSync) => {
    const rows = (sql: string) =>
      db
        .prepare(sql)
        .all()
        .map((row) => Object.values(row))
    return [
      expectEqual(
        'each format, with its direction and status',
        rows('SELECT id, type, status FROM patterns ORDER BY id'),
        [
          [1, 'credit', 'needs-review'],
          [2, 'credit', 'approved'],
          [3, 'credit', 'rejected'],
          [4, 'debit', 'needs-review'],
          [5, 'debit', 'approved'],
        ]
      ),
      expectEqual('no review time changed', rows('SELECT COUNT(*) FROM patterns WHERE updated_at <> created_at'), [
        [0],
      ]),
    ]
  },
}
