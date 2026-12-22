import * as schema from '@/db/schema'
import { categorizeMerchant, merchantReviewItems } from '@/services/statement-import/import-merchant-review'
import { commitStatementImport, planStatementImport } from '@/services/statement-import/import-statement'
import { prepareStatement } from '@/services/statement-import/prepare-statement'
import { loadStatementTemplates } from '@/services/statement-import/statement-templates'
import { nodeStatementCrypto } from '@/utils/statement-file/node-statement-crypto'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { expoSqliteOn } from '../node-expo-sqlite'
import { empty } from '../seeds/empty'
import { statementImport } from './statement-import'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

const NORMAL = path.join(__dirname, '../../../.maestro/files/statements/rose-test-normal.csv')

describe('statement-import', () => {
  let dir: string
  let db: DatabaseSync

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statement-import-spec-'))
    const file = path.join(dir, 'app.db')
    buildDatabase(file, empty, { now: new Date(2026, 11, 21, 12) })
    db = new DatabaseSync(file)
  })

  afterEach(() => {
    db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  /** What the app's import services write for the file, as the screen runs them; then the flow's new category. */
  async function importNormal({ stationery = true } = {}) {
    const app = drizzle(expoSqliteOn(db) as never, { schema }) as never
    const prepared = await prepareStatement({
      bytes: new Uint8Array(fs.readFileSync(NORMAL)),
      fileName: 'rose-test-normal.csv',
      crypto: nodeStatementCrypto,
      templates: await loadStatementTemplates(app),
    })
    if (prepared.status !== 'ready') throw new Error(`expected the file to be ready, got ${prepared.status}`)
    const plan = await planStatementImport(app, prepared.input)
    const result = await commitStatementImport(
      app,
      plan,
      { separate: [] },
      { encryptNarration: (text) => `enc:${btoa(text)}` }
    )
    if (result.status !== 'committed' || !stationery) return
    const merchants = merchantReviewItems(result.report)
    await categorizeMerchant(app, merchants[0], 'Groceries')
    await categorizeMerchant(app, merchants[1], 'Stationery')
  }

  it('passes on what the import services write for the file', async () => {
    await importNormal()

    const { lines, passed } = runCheck(statementImport, db, {})
    expect(lines.filter((line) => !line.startsWith('PASS'))).toEqual([])
    expect(passed).toBe(true)
  })

  it('fails before the import, and when the file is imported twice', async () => {
    expect(runCheck(statementImport, db, {}).passed).toBe(false)

    await importNormal()
    await importNormal({ stationery: false })
    expect(runCheck(statementImport, db, {}).lines).toContain('FAIL statement-import: the statement is imported once')
  })

  it('fails when no new category was made', async () => {
    await importNormal({ stationery: false })

    expect(runCheck(statementImport, db, {}).lines).toContain(
      'FAIL statement-import: Stationery is made once, by its letter on the next free slot, off the Home strip'
    )
  })
})
