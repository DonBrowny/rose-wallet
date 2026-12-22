import * as schema from '@/db/schema'
import { createCategory } from '@/services/database/categories-repository'
import { getDrizzleDb } from '@/services/database/db'
import { recategoriseExpense } from '@/services/database/merchant-category-groups-repository'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { expoSqliteOn } from '../node-expo-sqlite'
import { standard } from '../seeds/standard'
import { newCategory } from './new-category'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

describe('new-category', () => {
  let dir: string
  let db: DatabaseSync
  let app: ReturnType<typeof drizzle>

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'new-category-check-spec-'))
    const file = path.join(dir, 'app.db')
    buildDatabase(file, standard, { now: new Date(2026, 11, 22, 12) })
    db = new DatabaseSync(file)
    app = drizzle(expoSqliteOn(db) as never, { schema })
    jest.mocked(getDrizzleDb).mockReturnValue(app as never)
  })

  afterEach(() => {
    db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  /** What the flow does through the app's own code. */
  async function runFlow() {
    const dairy = await createCategory('Dairy')
    await recategoriseExpense(app as never, { id: 1, categoryId: dairy.id, merchantId: 1, allFromMerchant: false })
    await recategoriseExpense(app as never, { id: 1, categoryId: 10, merchantId: 1, allFromMerchant: false })
    const petCare = await createCategory('Pet care')
    await recategoriseExpense(app as never, { id: 1, categoryId: petCare.id, merchantId: 1, allFromMerchant: false })
    await createCategory('Coffee')
  }

  it('passes once the flow has run', async () => {
    await runFlow()

    const { lines, passed } = runCheck(newCategory, db)
    expect(lines.filter((line) => !line.startsWith('PASS'))).toEqual([])
    expect(passed).toBe(true)
  })

  it('fails on the seed alone', () => {
    const { passed, lines } = runCheck(newCategory, db)

    expect(passed).toBe(false)
    expect(lines).toContain(
      'FAIL new-category: Dairy, Pet care and Coffee are new, by letter on the next free slots, off the Home strip'
    )
  })

  it('fails when a second Pets was made', async () => {
    await runFlow()
    db.prepare("INSERT INTO categories (name, color_slot) VALUES ('pets', 3)").run()

    const { lines } = runCheck(newCategory, db)
    expect(lines).toContain('FAIL new-category: one category of each name, whatever its capitals')
  })

  it('fails when the expense stayed in Pets', async () => {
    await runFlow()
    db.prepare('UPDATE transactions SET category_id = 10 WHERE id = 1').run()

    const { lines } = runCheck(newCategory, db)
    expect(lines).toContain(
      'FAIL new-category: Swiggy’s ₹486 is in Pet care, and every other expense keeps its category'
    )
  })
})
