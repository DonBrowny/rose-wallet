import * as schema from '@/db/schema'
import { deleteUserTemplate } from '@/services/statement-import/statement-templates'
import { undoStatementImport } from '@/services/statement-import/undo-statement-import'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { expoSqliteOn } from '../node-expo-sqlite'
import { HDFC_IMPORT, statements, UNION_IMPORT } from '../seeds/statements'
import { pastImportsUndo, statementTemplatesDeleted } from './statement-lists'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

describe('statement lists checks', () => {
  let dir: string
  let db: DatabaseSync
  let app: never

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'statement-lists-spec-'))
    const file = path.join(dir, 'app.db')
    buildDatabase(file, statements, { now: new Date(2026, 11, 21, 12) })
    db = new DatabaseSync(file)
    app = drizzle(expoSqliteOn(db) as never, { schema }) as never
  })

  afterEach(() => {
    db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  const failures = (check: typeof pastImportsUndo) => runCheck(check, db, {}).lines.filter((l) => !l.startsWith('PASS'))

  it('past-imports-undo passes once the app undoes the HDFC import, and only then', async () => {
    expect(runCheck(pastImportsUndo, db, {}).passed).toBe(false)

    expect(await undoStatementImport(app, HDFC_IMPORT)).toBe(3)

    expect(failures(pastImportsUndo)).toEqual([])
  })

  it('past-imports-undo fails when the other import was undone too', async () => {
    await undoStatementImport(app, HDFC_IMPORT)
    await undoStatementImport(app, UNION_IMPORT)

    expect(runCheck(pastImportsUndo, db, {}).passed).toBe(false)
  })

  it('statement-templates passes once the app deletes both templates, and only then', async () => {
    expect(runCheck(statementTemplatesDeleted, db, {}).passed).toBe(false)

    await deleteUserTemplate(app, 1)
    await deleteUserTemplate(app, 2)

    expect(failures(statementTemplatesDeleted)).toEqual([])
  })
})
