// After the screen flows of Statement templates and Past imports (#120) on the statements seed.
//   pnpm test:screens past-imports-seeded           then  pnpm device:data check past-imports-undo
//   pnpm test:screens statement-templates-seeded    then  pnpm device:data check statement-templates
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'
import { HDFC_IMPORT, UNION_IMPORT } from '../seeds/statements'

export const pastImportsUndo: Check = {
  name: 'past-imports-undo',
  description: 'After past-imports-seeded: the HDFC import is undone; Union Bank’s rows, the SMS and the manual stay.',
  setup: 'load statements, then run past-imports-seeded.yaml',
  run: (db: DatabaseSync) => {
    const imports = db.prepare('SELECT id FROM statement_imports ORDER BY id').all()
    const rows = db.prepare('SELECT id, source, source_id FROM transactions ORDER BY id').all()
    return [
      expectEqual('only the Union Bank import is left', imports, [{ id: UNION_IMPORT }]),
      expectEqual('the HDFC import’s three rows are gone, and nothing else', rows, [
        { id: 4, source: 'statement', source_id: UNION_IMPORT },
        { id: 5, source: 'statement', source_id: UNION_IMPORT },
        { id: 6, source: 'sms', source_id: null },
        { id: 7, source: 'manual', source_id: null },
      ]),
      expectEqual(
        'no row points at the undone import',
        db.prepare('SELECT count(*) AS n FROM transactions WHERE source_id = ?').get(HDFC_IMPORT),
        { n: 0 }
      ),
    ]
  },
}

export const statementTemplatesDeleted: Check = {
  name: 'statement-templates',
  description: 'After statement-templates-seeded: both of the user’s templates are deleted; the imports stay.',
  setup: 'load statements, then run statement-templates-seeded.yaml',
  run: (db: DatabaseSync) => [
    expectEqual('no template of the user’s own is left', db.prepare('SELECT id FROM statement_templates').all(), []),
    expectEqual(
      'the imports made with them stay, with their rows',
      db.prepare('SELECT count(*) AS imports FROM statement_imports').get(),
      { imports: 2 }
    ),
    expectEqual('every transaction stays', db.prepare('SELECT count(*) AS n FROM transactions').get(), { n: 7 }),
  ],
}
