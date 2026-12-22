// After .maestro/screens/import-statement-seeded.yaml (#118) on the empty seed: the made-up statement
// .maestro/files/statements/rose-test-normal.csv was imported once, with the built-in SBI savings template. Its six
// rows are in Rose as statement transactions, and the import is recorded with its counts. Stationery, made from
// "Another category" (#122), is a new category by its letter on the next free slot, off the Home strip, and the
// second merchant's transactions are in it.
//   pnpm test:screens import-statement-seeded
//   pnpm device:data check statement-import
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'

/** The file's rows: day (the statement's own date), amount, and money out or in. */
export const NORMAL_ROWS = [
  { day: '2026-11-02', amount: 120, type: 'debit' },
  { day: '2026-11-04', amount: 450.5, type: 'debit' },
  { day: '2026-11-06', amount: 50000, type: 'credit' },
  { day: '2026-11-09', amount: 180, type: 'debit' },
  { day: '2026-11-12', amount: 340, type: 'debit' },
  { day: '2026-11-14', amount: 1000, type: 'debit' },
]

export const statementImport: Check = {
  name: 'statement-import',
  description: 'After import-statement-seeded: the six rows of rose-test-normal.csv are in Rose, imported once.',
  setup: 'load empty, then run import-statement-seeded.yaml',
  run: (db: DatabaseSync) => {
    const imports = db
      .prepare(
        'SELECT template_id, file_name, account, row_count, inserted_count, duplicate_count FROM statement_imports'
      )
      .all()
    // A statement date is stored at local noon on the phone. Read in this computer's time zone, it is the same day
    // as long as the two zones are less than 12 hours apart.
    const rows = db
      .prepare(
        `SELECT date(occurred_at, 'unixepoch', 'localtime') AS day, amount, type, source, description
         FROM transactions ORDER BY occurred_at, id`
      )
      .all() as unknown as { day: string; amount: number; type: string; source: string; description: string | null }[]

    return [
      expectEqual('the statement is imported once', imports, [
        {
          template_id: 'sbi-savings',
          file_name: 'rose-test-normal.csv',
          account: '9876',
          row_count: 6,
          inserted_count: 6,
          duplicate_count: 0,
        },
      ]),
      expectEqual(
        'its six rows are statement transactions, with their dates, amounts and directions',
        rows.map(({ day, amount, type, source }) => ({ day, amount, type, source })),
        NORMAL_ROWS.map((row) => ({ ...row, source: 'statement' }))
      ),
      expectEqual(
        'Stationery is made once, by its letter on the next free slot, off the Home strip',
        db
          .prepare(
            "SELECT icon, color_slot AS slot, is_favorite AS favorite FROM categories WHERE lower(name) = 'stationery'"
          )
          .all()
          .map((row) => ({ ...row })),
        [{ icon: null, slot: 3, favorite: 0 }]
      ),
      expectEqual(
        'a merchant’s transactions are in Stationery',
        (
          db
            .prepare(
              "SELECT count(*) AS n FROM transactions t JOIN categories c ON c.id = t.category_id WHERE c.name = 'Stationery'"
            )
            .get() as { n: number }
        ).n > 0,
        true
      ),
      expectEqual(
        'their text is stored encrypted',
        rows.filter((row) => !row.description || /SUNRISE|RIVERSIDE|EMPLOYER|MEDICALS|STATIONERS/.test(row.description))
          .length,
        0
      ),
    ]
  },
}
