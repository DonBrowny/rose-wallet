import {
  categories,
  merchantCategoryGroups,
  merchants,
  statementImports,
  statementTemplates,
  transactions,
} from '@/db/schema'
import {
  FIXTURE_PASSWORD,
  FIXTURE_TEMPLATE,
  fixtureTextRows,
} from '@/utils/statement-file/fixtures/statement-sheet-fixture'
import { openPersistentSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { eq } from 'drizzle-orm'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { EXIT, runImport, runImports, runMerchant, runMerchants, runUndo, type CliIo } from './commands'

// Synthetic statements only (see statement-sheet-fixture.ts).
const ENCRYPTED_FIXTURE = path.join(__dirname, '../../src/utils/statement-file/fixtures/agile-encrypted.xlsx')

function capture(askPassword?: CliIo['askPassword']) {
  const lines: string[] = []
  return { io: { out: (line = '') => lines.push(line), askPassword } as CliIo, lines, text: () => lines.join('\n') }
}

function writeCsv(rows: string[][]): string {
  const file = path.join(os.tmpdir(), `statement-cli-${process.pid}-${Math.random().toString(36).slice(2)}.csv`)
  fs.writeFileSync(
    file,
    rows.map((row) => row.map((cell) => (cell.includes(',') ? `"${cell}"` : cell)).join(',')).join('\n')
  )
  return file
}

describe('statement command', () => {
  let dbFile: string
  let local: LocalSqliteDb
  let db: LocalSqliteDb['db']
  let csv: string

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openPersistentSqliteDb(dbFile)
    db = local.db
    // The fixture's layout is not a default template: store it as a user template
    await db.insert(statementTemplates).values({
      name: FIXTURE_TEMPLATE.name,
      bank: FIXTURE_TEMPLATE.bank,
      definition: JSON.stringify(FIXTURE_TEMPLATE),
    })
    csv = writeCsv(fixtureTextRows())
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
    fs.rmSync(csv, { force: true })
  })

  it('reopens a database without applying the migrations again', async () => {
    local.client.close()
    local = await openPersistentSqliteDb(dbFile)
    db = local.db

    expect(await db.select().from(statementTemplates)).toHaveLength(1)
  })

  describe('import', () => {
    it('imports a statement, then nothing the second time', async () => {
      const first = capture()
      const second = capture()

      expect(await runImport(db, { file: csv }, first.io)).toBe(EXIT.ok)
      expect(await runImport(db, { file: csv }, second.io)).toBe(EXIT.ok)

      expect(first.text()).toContain('Template:  1 (Fixture Bank), header on row 4')
      expect(first.text()).toContain('Period:    2026-03-02 .. 2026-03-12')
      expect(first.text()).toContain('Account:   ••4321')
      expect(first.text()).toContain('Imported as #1: 5 inserted')
      // The 16-digit ref column is too long to match on, so same-account, same-day rows match as strong
      expect(second.text()).toContain(
        'Imported as #2: 0 inserted, 5 already in the ledger (ref 0, strong 5, weak 0, possible 0)'
      )
      expect(await db.select().from(transactions)).toHaveLength(5)
    })

    it('writes nothing on a dry run', async () => {
      const run = capture()

      expect(await runImport(db, { file: csv, dryRun: true }, run.io)).toBe(EXIT.ok)

      expect(run.text()).toContain('Plan:      5 new')
      expect(run.text()).toContain('Dry run: nothing was written.')
      expect(await db.select().from(transactions)).toHaveLength(0)
      expect(await db.select().from(merchants)).toHaveLength(0)
      expect(await db.select().from(statementImports)).toHaveLength(0)
    })

    it('lists weak matches, marks the ones to review, and inserts the ones passed to --separate', async () => {
      // An SMS for the café payment, with no reference, no account and no merchant
      await db.insert(transactions).values({
        amount: 450.5,
        type: 'debit',
        source: 'sms',
        occurredAt: new Date(2026, 2, 5, 9, 30),
      })
      const dryRun = capture()
      await runImport(db, { file: csv, dryRun: true }, dryRun.io)

      expect(dryRun.text()).toMatch(
        /row 6 +2026-03-05 +debit +450\.50 +POS 1234XXXXXX5678 CAFÉ RIVERSIDE += +#1 sms 2026-03-05 \(no merchant\) +weak +\[review\]/
      )

      const run = capture()
      expect(await runImport(db, { file: csv, separate: [6] }, run.io)).toBe(EXIT.ok)
      expect(run.text()).toContain('5 inserted (1 kept separate)')
    })

    it('rejects --separate for a row that is not to review', async () => {
      const run = capture()

      expect(await runImport(db, { file: csv, separate: [5] }, run.io)).toBe(EXIT.usage)
      expect(run.text()).toContain('row 5 is not a possible duplicate marked [review]')
      expect(await db.select().from(transactions)).toHaveLength(0)
    })

    it('shows the closest template and header candidates when none matches', async () => {
      await db.delete(statementTemplates)
      const run = capture()

      expect(await runImport(db, { file: csv }, run.io)).toBe(EXIT.failed)
      expect(run.text()).toContain('No template matches this file.')
      expect(run.text()).toContain('Rows that look like a header:')
      expect(run.text()).toContain('row 4 (5 data rows): Txn Date | Narration | Ref No | Debit | Credit | Balance')
    })

    it('uses the template given with --template', async () => {
      const run = capture()

      expect(await runImport(db, { file: csv, templateId: 'sbi-savings', dryRun: true }, run.io)).toBe(EXIT.failed)
      expect(run.text()).toContain('Could not parse with sbi-savings: header-not-found')
    })

    describe('password-protected files', () => {
      it('imports with the password given', async () => {
        const run = capture()

        expect(await runImport(db, { file: ENCRYPTED_FIXTURE, password: FIXTURE_PASSWORD }, run.io)).toBe(EXIT.ok)
        expect(run.text()).toContain('Imported as #1: 5 inserted')
      })

      it('asks for the password when it can', async () => {
        const askPassword = jest.fn().mockResolvedValue(FIXTURE_PASSWORD)
        const run = capture(askPassword)

        expect(await runImport(db, { file: ENCRYPTED_FIXTURE, dryRun: true }, run.io)).toBe(EXIT.ok)
        expect(askPassword).toHaveBeenCalledTimes(1)
      })

      it('explains what to do when it cannot ask, or the password is wrong', async () => {
        const noPassword = capture()
        const wrong = capture()

        expect(await runImport(db, { file: ENCRYPTED_FIXTURE }, noPassword.io)).toBe(EXIT.failed)
        expect(await runImport(db, { file: ENCRYPTED_FIXTURE, password: 'nope' }, wrong.io)).toBe(EXIT.failed)
        expect(noPassword.text()).toContain('give --password-file <path>')
        expect(wrong.text()).toContain('The password is not correct.')
      })
    })
  })

  describe('merchants and categories', () => {
    async function merchantId(name: string): Promise<number> {
      const [row] = await db.select().from(merchants).where(eq(merchants.name, name))
      return row.id
    }

    it('lists uncategorized merchants, then categorizes the next import of a merchant given a category', async () => {
      const first = capture()
      await runImport(db, { file: csv }, first.io)
      const dairy = await merchantId('Sunrise Dairy')

      const list = capture()
      await runMerchants(db, list.io)
      expect(list.text()).toContain('Merchants without a category (5):')
      expect(list.text()).toMatch(new RegExp(`#${dairy} +Sunrise Dairy +1 +120\\.00`))

      const set = capture()
      expect(await runMerchant(db, { merchantId: dairy, category: 'Groceries' }, set.io)).toBe(EXIT.ok)
      expect(set.text()).toContain(`#${dairy} Sunrise Dairy is now "Groceries": 1 transactions categorized.`)

      await runUndo(db, 1, capture().io)
      const again = capture()
      await runImport(db, { file: csv }, again.io)

      const [groceries] = await db.select().from(categories).where(eq(categories.name, 'Groceries'))
      const [dairyRow] = await db.select().from(transactions).where(eq(transactions.merchantId, dairy))
      expect(dairyRow.categoryId).toBe(groceries.id)
      expect(again.text()).not.toContain('Sunrise Dairy')
    })

    it('merges a merchant into another and gives the survivor the category', async () => {
      await runImport(db, { file: csv }, capture().io)
      const grocers = await merchantId('Green Grocers')
      const dairy = await merchantId('Sunrise Dairy')

      const run = capture()
      expect(await runMerchant(db, { merchantId: grocers, mergeInto: dairy, category: 'Food' }, run.io)).toBe(EXIT.ok)

      expect(run.lines).toEqual([
        `Merged #${grocers} Green Grocers into #${dairy} Sunrise Dairy.`,
        `#${dairy} Sunrise Dairy is now "Food": 2 transactions categorized.`,
      ])
      expect(await db.select().from(merchantCategoryGroups)).toHaveLength(1)
    })

    it('rejects an unknown merchant or a command with nothing to do', async () => {
      expect(await runMerchant(db, { merchantId: 999, category: 'Food' }, capture().io)).toBe(EXIT.failed)
      expect(await runMerchant(db, { merchantId: 1 }, capture().io)).toBe(EXIT.usage)
    })
  })

  describe('imports and undo', () => {
    it('lists imports and removes one', async () => {
      await runImport(db, { file: csv }, capture().io)

      const list = capture()
      await runImports(db, list.io)
      expect(list.lines[1]).toMatch(/^#1 .* statement-cli-.*\.csv +1 +2026-03-02 \.\. 2026-03-12 +5 +5 +0$/)

      const undo = capture()
      expect(await runUndo(db, 1, undo.io)).toBe(EXIT.ok)
      expect(undo.lines).toEqual(['Undid import #1: removed 5 transactions.'])
      expect(await db.select().from(transactions)).toHaveLength(0)
    })
  })
})
