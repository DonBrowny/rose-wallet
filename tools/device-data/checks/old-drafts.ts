// After a scan for formats on the old-drafts seed (#277): the draft that needs review has a place for the merchant
// where its messages differ, and keeps its status and review time; the format in use and the ignored one are as the
// seed stored them.
//   pnpm test:screens format-old-draft
//   pnpm device:data check old-drafts
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'
import { OLD_DRAFT_TEMPLATES } from '../seeds/old-drafts'

const DRAFTED =
  /^Rose Place Bank: Rs\.<AMT> debited from A\/c XX0000 on \d\d-12-26 towards <MERCHANT>\. Made-up message for a test\.$/

export const oldDraftsCheck: Check = {
  name: 'old-drafts',
  description:
    'After a scan on old-drafts: the draft has a place for the merchant, the formats in use and ignored don’t.',
  setup: 'load old-drafts, then run format-old-draft.yaml',
  run: (db: DatabaseSync) => {
    const rows = (sql: string) =>
      db
        .prepare(sql)
        .all()
        .map((row) => Object.values(row))
    // The draft is drafted again from one of its messages: its date is that message's.
    const drafted = (template: unknown) =>
      typeof template === 'string' && DRAFTED.test(template) ? 'place for the merchant' : template
    return [
      expectEqual(
        'each format, with its status and template',
        rows('SELECT id, status, extraction_pattern FROM patterns WHERE id <= 3 ORDER BY id').map(
          ([id, status, template]) => [id, status, drafted(template)]
        ),
        [
          [1, 'needs-review', 'place for the merchant'],
          [2, 'approved', OLD_DRAFT_TEMPLATES.inUse],
          [3, 'rejected', OLD_DRAFT_TEMPLATES.ignored],
        ]
      ),
      expectEqual('no review time changed', rows('SELECT COUNT(*) FROM patterns WHERE updated_at <> created_at'), [
        [0],
      ]),
    ]
  },
}
