// After .maestro/screens/template-builder-files.yaml (#119) on the empty seed: a template was built in the template
// builder from the made-up .maestro/files/statements/rose-test-new-layout.csv, which no built-in template reads, and
// the statement was imported with it. The template holds the columns the user marked, and its four rows are in Rose.
//   pnpm test:screens template-builder-files
//   pnpm device:data check template-builder
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'

/** The template the flow builds: the marks Rose detected, day-first dates, and the name and bank typed. */
export const BUILT_TEMPLATE = {
  name: 'Coastal savings',
  bank: 'Sample Coastal Bank',
  columns: [
    { role: 'date', header: 'Txn Date', format: 'dd/MM/yyyy' },
    { role: 'narration', header: 'Particulars' },
    { role: 'ref', header: 'Chq / Ref' },
    { role: 'debit', header: 'Withdrawals' },
    { role: 'credit', header: 'Deposits' },
  ],
}

/** The file's rows: day (the statement's own date), amount, and money out or in. */
export const NEW_LAYOUT_ROWS = [
  { day: '2026-05-02', amount: 180, type: 'debit' },
  { day: '2026-05-06', amount: 42000, type: 'credit' },
  { day: '2026-05-09', amount: 640, type: 'debit' },
  { day: '2026-05-11', amount: 312, type: 'debit' },
]

export const templateBuilder: Check = {
  name: 'template-builder',
  description: 'After template-builder-files: the template built from rose-test-new-layout.csv, and its four rows.',
  setup: 'load empty, then run template-builder-files.yaml',
  run: (db: DatabaseSync) => {
    const templates = db.prepare('SELECT id, name, bank, definition FROM statement_templates').all() as unknown as {
      id: number
      name: string
      bank: string
      definition: string
    }[]
    const imports = db.prepare('SELECT template_id, file_name, row_count, inserted_count FROM statement_imports').all()
    // A statement date is stored at local noon on the phone: the same day here while the zones are under 12 hours apart
    const rows = db
      .prepare(
        `SELECT date(occurred_at, 'unixepoch', 'localtime') AS day, amount, type, source FROM transactions
         ORDER BY occurred_at, id`
      )
      .all()
    const definition = templates[0] ? JSON.parse(templates[0].definition) : null

    return [
      expectEqual(
        'one template is saved, with the name and bank typed',
        templates.map(({ name, bank }) => ({ name, bank })),
        [{ name: BUILT_TEMPLATE.name, bank: BUILT_TEMPLATE.bank }]
      ),
      expectEqual(
        'it holds the columns marked, with day-first dates',
        definition?.columns ?? null,
        BUILT_TEMPLATE.columns
      ),
      expectEqual('the statement is imported once, with it', imports, [
        {
          template_id: templates[0] ? String(templates[0].id) : null,
          file_name: 'rose-test-new-layout.csv',
          row_count: 4,
          inserted_count: 4,
        },
      ]),
      expectEqual(
        'its four rows are statement transactions, with their dates, amounts and directions',
        rows,
        NEW_LAYOUT_ROWS.map((row) => ({ ...row, source: 'statement' }))
      ),
    ]
  },
}
