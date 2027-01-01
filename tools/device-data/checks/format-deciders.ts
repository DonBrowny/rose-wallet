// After the app started on the message-formats seed built at the schema before #282 (--at 0013): every format keeps its
// status and review time, and one approved or ignored is the user's decision.
//   pnpm device:data load message-formats --at 0013
//   pnpm device:data check format-deciders
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'

export const formatDeciders: Check = {
  name: 'format-deciders',
  description: 'After an update to #282: each format keeps its status, and one approved or ignored is the user’s.',
  setup: 'load message-formats --at 0013, and let the app start',
  run: (db: DatabaseSync) => {
    const rows = (sql: string) =>
      db
        .prepare(sql)
        .all()
        .map((row) => Object.values(row))
    return [
      expectEqual(
        'each format, with its status and who decided',
        rows('SELECT id, status, decided_by FROM patterns ORDER BY id'),
        [
          [1, 'needs-review', null],
          [2, 'approved', 'user'],
          [3, 'rejected', 'user'],
        ]
      ),
      expectEqual('no review time changed', rows('SELECT COUNT(*) FROM patterns WHERE updated_at <> created_at'), [
        [0],
      ]),
    ]
  },
}
