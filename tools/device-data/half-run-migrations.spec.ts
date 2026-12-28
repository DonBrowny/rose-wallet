// What a migration that fails halfway leaves behind at start-up, and that the next start finishes it: the app's own
// migrator, app migrations and Drizzle driver, on a database an older version left. The driver matters: with an async
// callback its transactions end at the first await, so the rows changed before a failure stay changed.
import * as schema from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { appMigrations, runMigrations } from '@/services/migrations'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { decryptText, encryptTextWithSecret, getEncryptionSecret, LEGACY_SECRET } from '@/utils/crypto/secure-text'
import { getPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { storage } from '@/utils/mmkv/storage'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import { migrate } from 'drizzle-orm/expo-sqlite/migrator'
import { DatabaseSync } from 'node:sqlite'
import { insertSeed } from './build-db'
import { applyMigrations, lastAppliedMigration, migrationsUpTo, readJournal, readMigrations } from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'
import { seedData } from './seed-types'
import { LEGACY_CATEGORIES, legacyCategories } from './seeds/legacy-categories'

// Real AES-GCM: the library's own Jest mock is Node's crypto.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)

const SAMPLES_KEY = MMKV_KEYS.PATTERNS.DISCOVERY_SAMPLES_V2
// Synthetic messages only.
const MESSAGES = ['Rs.120.00 debited at Corner Dairy', 'Rs.45.50 debited at Bus Depot', 'Rs.9.00 debited at Kiosk']
const SAMPLES = [{ smsId: 1, body: MESSAGES[0] }]

const journal = readJournal()
let db: DatabaseSync
let app: ReturnType<typeof drizzle>

/** A database as version 1.3.0 left it: at 0006, with categories and expenses. */
beforeEach(() => {
  storage.clearAll()
  db = new DatabaseSync(':memory:')
  applyMigrations(db, migrationsUpTo(readMigrations(), '0006'))
  const now = new Date(2026, 11, 22, 12)
  insertSeed(db, seedData(legacyCategories, now), now)
  app = drizzle(expoSqliteOn(db) as never, { schema })
  jest.mocked(getDrizzleDb).mockReturnValue(app as never)
})

afterEach(() => {
  jest.restoreAllMocks()
  db.close()
})

const rows = (sql: string) => db.prepare(sql).all() as Record<string, unknown>[]
const categoryRows = () => rows('SELECT * FROM categories ORDER BY id')
const expenseRows = () => rows('SELECT * FROM transactions ORDER BY id')

/** The app's SQL migrations; `break0007` spoils the second statement of 0007. */
function sqlMigrations({ break0007 = false } = {}) {
  const migrations = Object.fromEntries(
    readMigrations().map(({ statements }, index) => [
      `m${String(index).padStart(4, '0')}`,
      statements.join('--> statement-breakpoint'),
    ])
  )
  if (break0007) migrations.m0007 = migrations.m0007.replace('color_slot', 'icon')
  return { journal: { entries: journal }, migrations }
}

/** Has SQLite refuse to change one row of a table, until `mend`. */
function breakRow(table: string, id: number) {
  db.exec(`CREATE TRIGGER refuse BEFORE UPDATE ON ${table} WHEN OLD.id = ${id}
    BEGIN SELECT RAISE(ABORT, 'disk full'); END`)
  return { mend: () => db.exec('DROP TRIGGER refuse') }
}

describe('SQL migration 0007, which fails at its second statement', () => {
  it('leaves the database as it was, with no record of it, and runs whole at the next start', async () => {
    const before = { categories: categoryRows(), expenses: expenseRows() }

    await expect(migrate(app, sqlMigrations({ break0007: true }))).rejects.toThrow()

    expect(lastAppliedMigration(db)).toBe(journal[6].when)
    expect({ categories: categoryRows(), expenses: expenseRows() }).toEqual(before)

    await migrate(app, sqlMigrations())
    expect(lastAppliedMigration(db)).toBe(journal[journal.length - 1].when)
    // Later migrations add columns.
    expect(expenseRows()).toEqual(before.expenses.map((row) => expect.objectContaining(row)))
  })
})

describe('the app migrations', () => {
  beforeEach(() => migrate(app, sqlMigrations()))

  it('category-look: keeps the categories done before the failure, and does the others at the next start', async () => {
    const expenses = expenseRows()
    const { mend } = breakRow('categories', 6)

    expect(await runMigrations(appMigrations)).toEqual({ success: false, error: 'category-look: disk full' })
    const left = categoryRows().filter((row) => row.color_slot === -1)
    expect(left.length).toBeGreaterThan(0)
    expect(left.length).toBeLessThan(LEGACY_CATEGORIES.length)
    const done = categoryRows().filter((row) => row.color_slot !== -1)

    mend()
    expect(await runMigrations(appMigrations)).toEqual({ success: true })
    const after = categoryRows()
    expect(after.map(({ id, name }) => ({ id, name }))).toEqual(LEGACY_CATEGORIES.map(({ id, name }) => ({ id, name })))
    expect(after.filter((row) => row.color_slot === -1)).toEqual([])
    expect(after).toEqual(expect.arrayContaining(done))
    expect(expenseRows()).toEqual(expenses)
  })

  it('pattern-samples-encryption: keeps the plain samples when they cannot be saved', async () => {
    storage.set(MMKV_KEYS.APP.SMS_SECRET, 'test-secret')
    storage.set(SAMPLES_KEY, JSON.stringify({ a: SAMPLES }))
    failToSaveOnce(SAMPLES_KEY)

    expect(await runMigrations(appMigrations)).toEqual({
      success: false,
      error: 'pattern-samples-encryption: Failed to set value',
    })
    expect(getPatternSamplesByName('a')).toEqual(SAMPLES)

    expect(await runMigrations(appMigrations)).toEqual({ success: true })
    expect(storage.getString(SAMPLES_KEY)).not.toContain('Corner Dairy')
    expect(getPatternSamplesByName('a')).toEqual(SAMPLES)
  })

  describe('sms-encryption-v1, on messages of a version before 1.2.4', () => {
    beforeEach(() => {
      const insert = db.prepare('INSERT INTO sms_messages (id, sender, body, date_time) VALUES (?, ?, ?, 0)')
      MESSAGES.forEach((body, index) =>
        insert.run(
          index + 1,
          encryptTextWithSecret('VM-TESTBK', LEGACY_SECRET),
          encryptTextWithSecret(body, LEGACY_SECRET)
        )
      )
    })

    const storedMessages = () =>
      rows('SELECT body FROM sms_messages ORDER BY id').map((row) => decryptText(row.body as string))

    it('reads every message after it failed halfway and ran again', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
      const { mend } = breakRow('sms_messages', 2)

      expect(await runMigrations(appMigrations)).toEqual({ success: false, error: 'sms-encryption-v1: disk full' })
      expect(getEncryptionSecret()).toBeUndefined()

      mend()
      expect(await runMigrations(appMigrations)).toEqual({ success: true })
      expect(storedMessages()).toEqual(MESSAGES)
      expect(warn).not.toHaveBeenCalled()
    })

    it('reads every message after the secret could not be saved at the end', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      failToSaveOnce(MMKV_KEYS.APP.SMS_SECRET)

      expect(await runMigrations(appMigrations)).toMatchObject({ success: false })
      expect(await runMigrations(appMigrations)).toEqual({ success: true })
      expect(storedMessages()).toEqual(MESSAGES)
    })
  })
})

/** MMKV throws when it cannot write, for one when the phone's storage is full. */
function failToSaveOnce(key: string) {
  const set = storage.set.bind(storage)
  let hasFailed = false
  jest.spyOn(storage, 'set').mockImplementation((name, value) => {
    if (name === key && !hasFailed) {
      hasFailed = true
      throw new Error('Failed to set value')
    }
    set(name, value)
  })
}
