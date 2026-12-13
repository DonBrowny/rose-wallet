import * as schema from '@/db/schema'
import { createClient, type Client } from '@libsql/client/node'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

// Opens the app's schema on a local SQLite file, outside Expo, for specs and for the
// local statement-import command. Node only: never import this from app code.

export const DRIZZLE_DIR = path.join(__dirname, '../drizzle')

export type LocalDb = LibSQLDatabase<typeof schema>

export interface LocalSqliteDb {
  client: Client
  db: LocalDb
}

// Inclusive bounds on the migration index: the 4-digit prefix of the file name
// (0006_stiff_rafael_vega.sql is 6). Omit a bound to leave that side open.
export interface MigrationRange {
  from?: number
  to?: number
}

// A bare `:memory:` URL is not usable: @libsql/client's local driver opens a separate
// connection for db.transaction(), and an anonymous `:memory:` database is private
// per-connection, so the schema "disappears" (every table lookup after a transaction
// fails with "no such table"). A real temp file is shared across connections like
// production SQLite is, so it doesn't hit this.
export function tempDbPath(): string {
  return path.join(os.tmpdir(), `rose-wallet-test-${process.pid}-${Math.random().toString(36).slice(2)}.db`)
}

export function removeDbFile(file: string) {
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    fs.rmSync(`${file}${suffix}`, { force: true })
  }
}

function migrationIndex(fileName: string): number {
  return Number.parseInt(fileName.slice(0, 4), 10)
}

export function listMigrationFiles(range: MigrationRange = {}): string[] {
  const { from = 0, to = Number.POSITIVE_INFINITY } = range
  return fs
    .readdirSync(DRIZZLE_DIR)
    .filter((f) => f.endsWith('.sql'))
    .filter((f) => migrationIndex(f) >= from && migrationIndex(f) <= to)
    .sort()
}

export async function applyMigrations(client: Client, range: MigrationRange = {}) {
  for (const migrationFile of listMigrationFiles(range)) {
    await client.executeMultiple(fs.readFileSync(path.join(DRIZZLE_DIR, migrationFile), 'utf-8'))
  }
}

// Opens `file` and applies the migrations in `range` (all of them by default). The
// migrations are applied as plain SQL with no bookkeeping table, so point this at a
// new file: reopening a migrated file would try to create the tables again.
export async function openLocalSqliteDb(file: string, range: MigrationRange = {}): Promise<LocalSqliteDb> {
  const client = createClient({ url: `file:${file}` })
  await applyMigrations(client, range)
  return { client, db: drizzle(client, { schema }) }
}

// Opens (or creates) a local SQLite file that is kept between runs, such as the local
// statement-import command's database. Unlike openLocalSqliteDb, migrations are tracked in
// drizzle's own table, so reopening the file applies only the new ones.
export async function openPersistentSqliteDb(file: string): Promise<LocalSqliteDb> {
  const client = createClient({ url: `file:${file}` })
  const db = drizzle(client, { schema })
  await migrate(db, { migrationsFolder: DRIZZLE_DIR })
  return { client, db }
}
