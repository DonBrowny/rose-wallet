// The app's Drizzle migrations (src/drizzle), applied on the Mac the way the app's migrator applies them.
//
// The app runs drizzle-orm/expo-sqlite/migrator (src/app/_layout.tsx). It splits each SQL file at
// "--> statement-breakpoint", runs the pieces, and records the migration in __drizzle_migrations as
// (hash '', created_at = the journal's `when`). At start it reads the row with the highest created_at and runs
// every migration whose `when` is later. So a database built here up to a tag has the same rows, and the app
// then runs only the migrations after that tag. migrations.spec.ts runs the app's migrator to prove it.
import type { DatabaseSync } from 'node:sqlite'
import * as fs from 'fs'
import * as path from 'path'

export const DRIZZLE_DIR = path.resolve(__dirname, '../../src/drizzle')
export const MIGRATIONS_TABLE = '__drizzle_migrations'
const BREAKPOINT = '--> statement-breakpoint'

export interface JournalEntry {
  idx: number
  when: number
  tag: string
  breakpoints: boolean
}

export interface Migration {
  tag: string
  when: number
  statements: string[]
}

export function readJournal(dir = DRIZZLE_DIR): JournalEntry[] {
  const journal = JSON.parse(fs.readFileSync(path.join(dir, 'meta', '_journal.json'), 'utf8'))
  return journal.entries
}

export function readMigrations(dir = DRIZZLE_DIR): Migration[] {
  return readJournal(dir).map((entry) => ({
    tag: entry.tag,
    when: entry.when,
    statements: fs.readFileSync(path.join(dir, `${entry.tag}.sql`), 'utf8').split(BREAKPOINT),
  }))
}

/**
 * The journal entries up to and including `at`: a full tag (0006_stiff_rafael_vega) or its number (0006).
 * Every entry when `at` is left out.
 */
export function migrationsUpTo<T extends { tag: string }>(entries: readonly T[], at?: string): T[] {
  if (at === undefined) return [...entries]
  const index = entries.findIndex((entry) => entry.tag === at || entry.tag.split('_')[0] === at)
  if (index === -1) {
    throw new Error(`No migration "${at}". Tags: ${entries.map((entry) => entry.tag).join(', ')}.`)
  }
  return entries.slice(0, index + 1)
}

/** Applies the migrations and records each one as the app's migrator does, in one transaction. */
export function applyMigrations(db: DatabaseSync, migrations: readonly Migration[]): void {
  // The same table the migrator creates (SERIAL is no SQLite type: id stays NULL, as on the phone).
  db.exec(
    `CREATE TABLE IF NOT EXISTS "${MIGRATIONS_TABLE}" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)`
  )
  const record = db.prepare(`INSERT INTO "${MIGRATIONS_TABLE}" ("hash", "created_at") VALUES (?, ?)`)
  db.exec('BEGIN')
  try {
    for (const migration of migrations) {
      for (const statement of migration.statements) db.exec(statement)
      // The expo-sqlite migrator has no file system to hash the SQL with: its hash is ''.
      record.run('', migration.when)
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

/** The `when` of the newest migration the database has, or null for none. */
export function lastAppliedMigration(db: DatabaseSync): number | null {
  const row = db.prepare(`SELECT max(created_at) AS last FROM "${MIGRATIONS_TABLE}"`).get() as
    { last: number | null } | undefined
  return row?.last ?? null
}
