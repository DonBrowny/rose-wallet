import { assignCategoryLooks } from '@/services/migrations/category-look-migration'
import * as schema from '@/db/schema'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import { migrate } from 'drizzle-orm/expo-sqlite/migrator'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from './build-db'
import { expectEqual, expectNone, formatResults, runCheck, shortDiff, type Check } from './check-runner'
import { categoryLooks } from './checks/category-looks'
import { GROCERIES, recategoriseMerchant, SWIGGY } from './checks/recategorise-merchant'
import { recategoriseExpense } from '@/services/database/merchant-category-groups-repository'
import { standard } from './seeds/standard'
import { DRIZZLE_DIR, readJournal } from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'
import { legacyCategories } from './seeds/legacy-categories'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

describe('shortDiff', () => {
  it('shows only the entries of two lists that differ', () => {
    expect(shortDiff([{ id: 1 }, { id: 2 }, { id: 3 }], [{ id: 1 }, { id: 5 }, { id: 3 }])).toEqual([
      '- {"id":2}',
      '+ {"id":5}',
    ])
  })

  it('shows a missing or an extra entry', () => {
    expect(shortDiff([1, 2], [1])).toEqual(['- 2'])
    expect(shortDiff([1], [1, 2])).toEqual(['+ 2'])
  })

  it('shows two plain values', () => {
    expect(shortDiff(3, 4)).toEqual(['- 3', '+ 4'])
  })

  it('cuts a long diff short', () => {
    const lines = shortDiff(
      Array.from({ length: 20 }, (_, i) => i),
      Array.from({ length: 20 }, (_, i) => -i - 1)
    )
    expect(lines).toHaveLength(13)
    expect(lines[12]).toBe('  … 28 more lines')
  })
})

describe('formatResults', () => {
  it('prints PASS lines, and FAIL lines with their diff', () => {
    expect(formatResults('demo', [expectEqual('same', 1, 1), expectNone('no problems', ['slot 3 shared'])])).toEqual([
      'PASS demo: same',
      'FAIL demo: no problems',
      '    + slot 3 shared',
    ])
  })
})

describe('runCheck', () => {
  const db = new DatabaseSync(':memory:')

  it('passes when every assertion passes', () => {
    const check: Check = { name: 'ok', description: '', setup: '', run: () => [expectEqual('a', 1, 1)] }
    expect(runCheck(check, db)).toEqual({ lines: ['PASS ok: a'], passed: true })
  })

  it('fails when an assertion fails', () => {
    const check: Check = { name: 'bad', description: '', setup: '', run: () => [expectEqual('a', 1, 2)] }
    expect(runCheck(check, db).passed).toBe(false)
  })

  it('turns an error into a failure', () => {
    const check: Check = {
      name: 'broken',
      description: '',
      setup: '',
      run: () => {
        throw new Error('no such table: x')
      },
    }
    expect(runCheck(check, db)).toEqual({
      lines: ['FAIL broken: runs', '    - no error', '    + no such table: x'],
      passed: false,
    })
  })

  it('hands the check the files copied off the device', () => {
    const check: Check = {
      name: 'files',
      description: '',
      setup: '',
      files: ['cache/exports'],
      run: (_, files) => [expectEqual('a file', Object.keys(files), ['cache/exports/a.csv'])],
    }
    expect(runCheck(check, db, { 'cache/exports/a.csv': Buffer.from('x') }).passed).toBe(true)
    expect(runCheck(check, db).passed).toBe(false)
  })

  it('fails a check with no assertions', () => {
    expect(runCheck({ name: 'empty', description: '', setup: '', run: () => [] }, db).passed).toBe(false)
  })
})

describe('category-looks', () => {
  let dir: string
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'category-looks-spec-'))
  })
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

  /** legacy-categories as the phone has it after a start: the app's migrator, then its category-look migration. */
  async function startedApp(): Promise<DatabaseSync> {
    const file = path.join(dir, 'app.db')
    buildDatabase(file, legacyCategories, { now: new Date(2026, 11, 20, 12) })
    const db = new DatabaseSync(file)
    const app = drizzle(expoSqliteOn(db) as never, { schema })
    const journal = JSON.parse(fs.readFileSync(path.join(DRIZZLE_DIR, 'meta', '_journal.json'), 'utf8'))
    const migrations = Object.fromEntries(
      readJournal().map((entry) => [
        `m${String(entry.idx).padStart(4, '0')}`,
        fs.readFileSync(path.join(DRIZZLE_DIR, `${entry.tag}.sql`), 'utf8'),
      ])
    )
    await migrate(app, { journal, migrations })
    await assignCategoryLooks(app as never)
    return db
  }

  it('passes on the database the app leaves', async () => {
    const { lines, passed } = runCheck(categoryLooks, await startedApp())
    expect(lines.filter((line) => !line.startsWith('PASS'))).toEqual([])
    expect(passed).toBe(true)
    expect(lines).toHaveLength(6)
  })

  it('fails before the app has started', () => {
    const file = path.join(dir, 'before.db')
    buildDatabase(file, legacyCategories, { now: new Date(2026, 11, 20, 12) })
    expect(runCheck(categoryLooks, new DatabaseSync(file)).passed).toBe(false)
  })

  it('fails, with a diff, when an expense changed category', async () => {
    const db = await startedApp()
    db.exec('UPDATE transactions SET category_id = 12 WHERE id = 2')
    const { lines, passed } = runCheck(categoryLooks, db)
    expect(passed).toBe(false)
    expect(lines).toContain('FAIL category-looks: every expense keeps its category')
    expect(lines).toContain('    - {"id":2,"categoryId":5}')
    expect(lines).toContain('    + {"id":2,"categoryId":12}')
  })

  it('fails when two categories share a slot while one is free', async () => {
    const db = await startedApp()
    const { slot } = db.prepare("SELECT color_slot AS slot FROM categories WHERE name = 'Gym'").get() as {
      slot: number
    }
    db.prepare("UPDATE categories SET color_slot = ? WHERE name = 'Pets'").run(slot)
    expect(runCheck(categoryLooks, db).lines).toContain(
      'FAIL category-looks: no two categories share a slot while one is free (Other not counted)'
    )
  })

  it('does not count Other towards the slots', async () => {
    const db = await startedApp()
    // Other on any slot, even one another category has, is fine: it is drawn neutral.
    db.exec(
      "UPDATE categories SET color_slot = (SELECT color_slot FROM categories WHERE name = 'Food') WHERE name = 'Other'"
    )
    expect(runCheck(categoryLooks, db).passed).toBe(true)
  })
})

describe('recategorise-merchant', () => {
  let dir: string
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recategorise-spec-'))
  })
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

  function seeded(): DatabaseSync {
    const file = path.join(dir, 'app.db')
    buildDatabase(file, standard, { now: new Date(2026, 11, 20, 12) })
    return new DatabaseSync(file)
  }

  it('passes once the flow has moved Swiggy’s ₹486 alone, then all of Swiggy, to Groceries', async () => {
    const db = seeded()
    const app = drizzle(expoSqliteOn(db) as never, { schema })
    await recategoriseExpense(app as never, {
      id: 1,
      categoryId: GROCERIES,
      merchantId: SWIGGY,
      allFromMerchant: false,
    })
    await recategoriseExpense(app as never, { id: 1, categoryId: GROCERIES, merchantId: SWIGGY, allFromMerchant: true })

    const { lines, passed } = runCheck(recategoriseMerchant, db)
    expect(lines.filter((line) => !line.startsWith('PASS'))).toEqual([])
    expect(passed).toBe(true)
  })

  it('fails after the switch-off move alone: Swiggy’s other expenses and its category stay', async () => {
    const db = seeded()
    const app = drizzle(expoSqliteOn(db) as never, { schema })
    await recategoriseExpense(app as never, {
      id: 1,
      categoryId: GROCERIES,
      merchantId: SWIGGY,
      allFromMerchant: false,
    })

    const { lines } = runCheck(recategoriseMerchant, db)
    expect(lines).toContain('FAIL recategorise-merchant: Groceries is Swiggy’s only category')
    expect(lines).toContain('FAIL recategorise-merchant: every Swiggy expense is in Groceries')
    expect(lines).toContain('PASS recategorise-merchant: every other expense keeps its category')
  })
})
