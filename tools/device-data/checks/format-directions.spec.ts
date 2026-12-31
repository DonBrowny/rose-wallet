import * as schema from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { fetchMessageFormats } from '@/services/database/message-formats-repository'
import { formatDirectionMigration } from '@/services/migrations/format-direction-migration'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { expoSqliteOn } from '../node-expo-sqlite'
import { moneyInFormats } from '../seeds/money-in-formats'
import { formatDirections } from './format-directions'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

let dir: string
let db: DatabaseSync

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'format-directions-spec-'))
  const file = path.join(dir, 'money-in-formats.db')
  buildDatabase(file, moneyInFormats, { now: new Date(2026, 11, 20, 12) })
  db = new DatabaseSync(file)
  jest.mocked(getDrizzleDb).mockReturnValue(drizzle(expoSqliteOn(db) as never, { schema }) as never)
})

afterEach(() => {
  db.close()
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('the money-in-formats seed and its check', () => {
  it('stores every format as money out, as before #270, so the check fails', async () => {
    expect(runCheck(formatDirections, db).passed).toBe(false)
    expect(await formatDirectionMigration.shouldRun()).toBe(true)
  })

  it('passes once the app has started: Message formats offers the spends only', async () => {
    await formatDirectionMigration.run()

    expect(runCheck(formatDirections, db).passed).toBe(true)
    expect(await formatDirectionMigration.shouldRun()).toBe(false)
    expect((await fetchMessageFormats()).map(({ id, status }) => [id, status])).toEqual([
      [4, 'needs-review'],
      [5, 'approved'],
    ])
  })
})
