import * as schema from '@/db/schema'
import { createStyledCategory, deleteCategory, updateCategory } from '@/services/database/category-edits-repository'
import { getDrizzleDb } from '@/services/database/db'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { expoSqliteOn } from '../node-expo-sqlite'
import { standard } from '../seeds/standard'
import { manageCategories } from './manage-categories'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

describe('manage-categories', () => {
  let dir: string
  let db: DatabaseSync

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'manage-categories-check-spec-'))
    const file = path.join(dir, 'app.db')
    buildDatabase(file, standard, { now: new Date(2026, 11, 22, 12) })
    db = new DatabaseSync(file)
    jest.mocked(getDrizzleDb).mockReturnValue(drizzle(expoSqliteOn(db) as never, { schema }) as never)
  })

  afterEach(() => {
    db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  /** What the flow saves, in its order, through the app's own code. Dairy's slot is the one Edit category offered. */
  async function runFlow() {
    await updateCategory(11, { name: 'Climbing', icon: 'dumbbell', colorSlot: 4 })
    await updateCategory(1, { name: 'Food & dining', icon: 'pizza', colorSlot: 0 })
    await createStyledCategory({ name: 'Dairy', icon: 'droplet', colorSlot: 0 })
    await deleteCategory(10)
  }

  it('passes once the flow has run', async () => {
    await runFlow()

    const { lines, passed } = runCheck(manageCategories, db)
    expect(lines.filter((line) => !line.startsWith('PASS'))).toEqual([])
    expect(passed).toBe(true)
  })

  it('fails on the seed alone', () => {
    const { passed, lines } = runCheck(manageCategories, db)

    expect(passed).toBe(false)
    expect(lines).toContain('FAIL manage-categories: Pets is gone')
  })
})
