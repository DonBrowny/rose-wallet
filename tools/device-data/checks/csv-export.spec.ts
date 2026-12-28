import * as schema from '@/db/schema'
import { fetchExportRows } from '@/services/database/export-repository'
import { expensesCsv } from '@/utils/export/expenses-csv'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { expoSqliteOn } from '../node-expo-sqlite'
import { csvExport as csvExportSeed } from '../seeds/csv-export'
import { csvExport } from './csv-export'
import { exportsRemoved } from './exports-removed'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

const FILE = 'cache/exports/rose-wallet-expenses-2026-12-21.csv'

describe('csv-export', () => {
  let dir: string
  let db: DatabaseSync

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'csv-export-spec-'))
    const file = path.join(dir, 'app.db')
    buildDatabase(file, csvExportSeed, { now: new Date(2026, 11, 21, 12) })
    db = new DatabaseSync(file)
  })

  afterEach(() => {
    db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  /** The file the app writes for this database. */
  async function exported(): Promise<string> {
    const app = drizzle(expoSqliteOn(db) as never, { schema })
    return expensesCsv(await fetchExportRows(app as never))
  }

  const asFiles = (files: Record<string, string>) =>
    Object.fromEntries(Object.entries(files).map(([name, text]) => [name, Buffer.from(text)]))

  function failures(files: Record<string, string>): string[] {
    return runCheck(csvExport, db, asFiles(files)).lines.filter((line) => line.startsWith('FAIL'))
  }

  it("passes on the file the app writes for the seed's database", async () => {
    const { lines, passed } = runCheck(csvExport, db, asFiles({ [FILE]: await exported() }))

    expect(lines.filter((line) => !line.startsWith('PASS'))).toEqual([])
    expect(passed).toBe(true)
  })

  it('fails when there is no file, or more than one', async () => {
    const text = await exported()

    expect(failures({})).toContain('FAIL csv-export: one file, named after its day')
    expect(failures({ [FILE]: text, 'cache/exports/rose-wallet-expenses-2026-12-20.csv': text })).toContain(
      'FAIL csv-export: one file, named after its day'
    )
  })

  it('fails when a deleted expense is exported', async () => {
    db.exec('UPDATE transactions SET deleted_at = NULL WHERE id = 6')
    const withDeleted = await exported()
    db.exec('UPDATE transactions SET deleted_at = occurred_at WHERE id = 6')

    expect(failures({ [FILE]: withDeleted })).toEqual([
      'FAIL csv-export: one row per counted transaction',
      'FAIL csv-export: each row as the database has it',
      'FAIL csv-export: no deleted expense and no transfer',
    ])
  })

  it('fails when a name loses its quotes, and when lines end in a bare LF', async () => {
    const text = await exported()

    expect(failures({ [FILE]: text.replaceAll('"Rajan ""RD"" Dairy, Pune"', 'Rajan "RD" Dairy, Pune') })).toContain(
      'FAIL csv-export: names with commas, quotes and line breaks are whole'
    )
    expect(failures({ [FILE]: text.replace(/\r\n/g, '\n') })).toContain('FAIL csv-export: every line ends with CRLF')
    expect(failures({ [FILE]: text.replace('\uFEFF', '') })).toEqual(['FAIL csv-export: starts with a byte order mark'])
  })
})

describe('exports-removed', () => {
  const db = new DatabaseSync(':memory:')

  it('passes when the exports folder is empty or gone, and fails while a file is left', () => {
    expect(runCheck(exportsRemoved, db, {}).passed).toBe(true)
    expect(runCheck(exportsRemoved, db, { [FILE]: Buffer.from('Date,Time') }).lines).toEqual([
      'FAIL exports-removed: no exported file',
      `    + ${FILE}`,
    ])
  })
})
