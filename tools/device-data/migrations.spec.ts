import { DatabaseSync } from 'node:sqlite'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import { migrate } from 'drizzle-orm/expo-sqlite/migrator'
import * as fs from 'fs'
import * as path from 'path'
import {
  applyMigrations,
  DRIZZLE_DIR,
  lastAppliedMigration,
  migrationsUpTo,
  readJournal,
  readMigrations,
} from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'

/** What the app's bundle hands its migrator: src/drizzle/migrations.js, as Metro builds it. */
function appMigrationsBundle() {
  const journal = JSON.parse(fs.readFileSync(path.join(DRIZZLE_DIR, 'meta', '_journal.json'), 'utf8'))
  const migrations: Record<string, string> = {}
  for (const entry of journal.entries) {
    migrations[`m${String(entry.idx).padStart(4, '0')}`] = fs.readFileSync(
      path.join(DRIZZLE_DIR, `${entry.tag}.sql`),
      'utf8'
    )
  }
  return { journal, migrations }
}

/** Runs the app's own migrator (drizzle-orm/expo-sqlite, as src/app/_layout.tsx does) on the database. */
function runAppMigrator(db: DatabaseSync) {
  return migrate(drizzle(expoSqliteOn(db) as never), appMigrationsBundle())
}

function columns(db: DatabaseSync, table: string): string[] {
  return (db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]).map((row) => row.name)
}

function migrationRows(db: DatabaseSync) {
  return db.prepare('SELECT id, hash, created_at FROM __drizzle_migrations ORDER BY created_at').all()
}

const journal = readJournal()
const last = journal[journal.length - 1]

describe('migrationsUpTo', () => {
  const entries = [{ tag: '0000_a' }, { tag: '0001_b' }, { tag: '0002_c' }]

  it('takes every migration when no tag is given', () => {
    expect(migrationsUpTo(entries)).toEqual(entries)
  })

  it('stops at a tag, given in full or by its number', () => {
    expect(migrationsUpTo(entries, '0001_b')).toEqual(entries.slice(0, 2))
    expect(migrationsUpTo(entries, '0001')).toEqual(entries.slice(0, 2))
  })

  it('refuses a tag that does not exist', () => {
    expect(() => migrationsUpTo(entries, '0009')).toThrow('No migration "0009"')
  })
})

describe('applyMigrations', () => {
  it('builds the schema up to --at, and the app migrator then runs only the later migrations', async () => {
    const db = new DatabaseSync(':memory:')
    applyMigrations(db, migrationsUpTo(readMigrations(), '0006'))
    expect(columns(db, 'categories')).not.toContain('color_slot')
    expect(lastAppliedMigration(db)).toBe(journal[6].when)

    await runAppMigrator(db)

    // 0007 ran (it adds the look columns); 0000 to 0006 did not run again (their CREATE TABLEs would fail).
    expect(columns(db, 'categories')).toEqual(expect.arrayContaining(['icon', 'color_slot']))
    expect(lastAppliedMigration(db)).toBe(last.when)
    expect(migrationRows(db)).toHaveLength(journal.length)
  })

  it('starts every merchant of an older version on Automatic (0010), whatever category it is linked to', async () => {
    const db = new DatabaseSync(':memory:')
    applyMigrations(db, migrationsUpTo(readMigrations(), '0009'))
    db.exec("INSERT INTO categories (id, name) VALUES (1, 'Food')")
    db.exec("INSERT INTO merchants (id, name) VALUES (1, 'Swiggy')")
    db.exec('INSERT INTO merchant_category_groups (merchant_id, category_id) VALUES (1, 1)')

    await runAppMigrator(db)

    expect({ ...db.prepare('SELECT * FROM merchants').get() }).toEqual({
      id: 1,
      name: 'Swiggy',
      always_ask: 0,
      chosen_category_id: null,
    })
  })

  it('adds the screenshots to a database of version 2.1.0 (0011), and leaves its expenses as they are', async () => {
    const db = new DatabaseSync(':memory:')
    applyMigrations(db, migrationsUpTo(readMigrations(), '0010'))
    db.exec(
      "INSERT INTO transactions (id, amount, type, source, created_at, updated_at) VALUES (1, 90, 'debit', 'manual', 1, 1)"
    )
    const before = db.prepare('SELECT * FROM transactions').all()

    await runAppMigrator(db)

    expect(db.prepare('SELECT * FROM transactions').all()).toEqual(before)
    expect(db.prepare('SELECT count(*) AS count FROM screenshots').get()).toEqual({ count: 0 })
    const add = db.prepare(
      `INSERT INTO screenshots (transaction_id, file, width, height, crop, marks, reading, app)
       VALUES (1, ?, 1, 1, '{}', '{}', '', 'gpay')`
    )
    add.run('a')
    // One for an expense, and it goes with the expense where the connection enforces that.
    expect(() => add.run('b')).toThrow('UNIQUE')
    db.exec('PRAGMA foreign_keys = ON; DELETE FROM transactions')
    expect(db.prepare('SELECT count(*) AS count FROM screenshots').get()).toEqual({ count: 0 })
  })

  it('adds the links of a scan to a database that has screenshots (0012), and leaves its rows as they are', async () => {
    const db = new DatabaseSync(':memory:')
    applyMigrations(db, migrationsUpTo(readMigrations(), '0011'))
    db.exec(`
      INSERT INTO sms_messages (id, sender, body, date_time) VALUES (1, 'a', 'a', 1);
      INSERT INTO transactions (id, sms_id, amount, type, source, created_at, updated_at)
      VALUES (1, 1, 90, 'debit', 'sms', 1, 1);
    `)
    const rows = () => [db.prepare('SELECT * FROM transactions').all(), db.prepare('SELECT * FROM sms_messages').all()]
    const before = rows()

    await runAppMigrator(db)

    expect(rows()).toEqual(before)
    db.exec("INSERT INTO scan_links (sms_id, transaction_id, scan_at, filled) VALUES (1, 1, 1, '[]')")
    // It goes with its transaction where the connection enforces that.
    db.exec('PRAGMA foreign_keys = ON; DELETE FROM transactions')
    expect(db.prepare('SELECT count(*) AS count FROM scan_links').get()).toEqual({ count: 0 })
  })

  it('says who decided about each stored format (0014): the user, for one approved or ignored (#282)', async () => {
    const db = new DatabaseSync(':memory:')
    applyMigrations(db, migrationsUpTo(readMigrations(), '0013'))
    db.exec(`
      INSERT INTO patterns (id, name, grouping_pattern, extraction_pattern, status, created_at, updated_at) VALUES
        (1, 'a', 'a', 'a', 'needs-review', 1, 1), (2, 'b', 'b', 'b', 'approved', 1, 1), (3, 'c', 'c', 'c', 'rejected', 1, 1);
    `)

    await runAppMigrator(db)

    expect(db.prepare('SELECT id, status, decided_by, updated_at FROM patterns ORDER BY id').all()).toEqual([
      { id: 1, status: 'needs-review', decided_by: null, updated_at: 1 },
      { id: 2, status: 'approved', decided_by: 'user', updated_at: 1 },
      { id: 3, status: 'rejected', decided_by: 'user', updated_at: 1 },
    ])
  })

  it('adds the receipts to a database that has screenshots (0013), and leaves its rows as they are', async () => {
    const db = new DatabaseSync(':memory:')
    applyMigrations(db, migrationsUpTo(readMigrations(), '0012'))
    db.exec(`
      INSERT INTO transactions (id, amount, type, source, created_at, updated_at) VALUES (1, 90, 'debit', 'manual', 1, 1);
      INSERT INTO screenshots (transaction_id, file, width, height, crop, marks, reading, app)
      VALUES (1, 'a', 1, 1, '{}', '{}', 'a', 'gpay');
    `)
    const rows = () => [db.prepare('SELECT * FROM transactions').all(), db.prepare('SELECT * FROM screenshots').all()]
    const before = rows()

    await runAppMigrator(db)

    expect(rows()).toEqual(before)
    const add = db.prepare(
      `INSERT INTO receipts (transaction_id, position, kind, file, preview_file, width, height, page_count, added_at)
       VALUES (1, ?, 'photo', 'a', 'b', 1, 1, 1, 1)`
    )
    add.run(1)
    add.run(2)
    // No two in one place.
    expect(() => add.run(2)).toThrow('UNIQUE')
    db.exec('PRAGMA foreign_keys = ON; DELETE FROM transactions')
    expect(db.prepare('SELECT count(*) AS count FROM receipts').get()).toEqual({ count: 0 })
  })

  it('writes the rows the app migrator writes', async () => {
    const built = new DatabaseSync(':memory:')
    applyMigrations(built, readMigrations())
    const byApp = new DatabaseSync(':memory:')
    await runAppMigrator(byApp)

    expect(migrationRows(built)).toEqual(migrationRows(byApp))
    expect(migrationRows(built)[0]).toEqual({ id: null, hash: '', created_at: journal[0].when })
  })

  it('leaves the app migrator nothing to do on a database with every migration', async () => {
    const db = new DatabaseSync(':memory:')
    applyMigrations(db, readMigrations())
    await expect(runAppMigrator(db)).resolves.toBeUndefined()
    expect(migrationRows(db)).toHaveLength(journal.length)
  })

  it('rolls back a migration that fails, leaving no record of it', () => {
    const db = new DatabaseSync(':memory:')
    expect(() =>
      applyMigrations(db, [
        { tag: '0000_ok', when: 1, statements: ['CREATE TABLE a (id integer)'] },
        { tag: '0001_bad', when: 2, statements: ['NOT SQL'] },
      ])
    ).toThrow()
    expect(migrationRows(db)).toEqual([])
    expect(columns(db, 'a')).toEqual([])
  })
})
