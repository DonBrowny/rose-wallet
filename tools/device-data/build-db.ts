// Builds a seed's database on the Mac: the app's migrations up to a tag, then the seed's rows.
// node:sqlite is built into Node 22 (.tool-versions), so this needs no native dependency.
import { DatabaseSync } from 'node:sqlite'
import type { FormatDecider, PatternStatus } from '@/db/schema'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { formatDirection } from '@/utils/pattern/format-direction'
import { NORMALIZER_VERSION, normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { applyMigrations, migrationsUpTo, readMigrations, type Migration } from './migrations'
import { resolveDate } from './relative-date'
import { seedData, type Seed, type SeedData } from './seed-types'

/** The app's colour slot for "no look chosen yet" (UNASSIGNED_COLOR_SLOT in src/db/schema.ts). */
const UNASSIGNED_COLOR_SLOT = -1

/** Drizzle's `mode: 'timestamp'` columns hold whole seconds. */
function seconds(date: Date): number {
  return Math.floor(date.getTime() / 1000)
}

type Row = Record<string, string | number | null>

function columnsOf(db: DatabaseSync, table: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]
  return new Set(rows.map((row) => row.name))
}

/** Inserts rows. A column the table does not have at this schema is an error, not dropped. */
function insert(db: DatabaseSync, table: string, rows: Row[]) {
  if (!rows.length) return
  const columns = columnsOf(db, table)
  for (const row of rows) {
    const names = Object.keys(row)
    const missing = names.filter((name) => !columns.has(name))
    if (missing.length) throw new Error(`${table} has no column ${missing.join(', ')} at this schema.`)
    const sql = `INSERT INTO "${table}" (${names.map((n) => `"${n}"`).join(', ')}) VALUES (${names.map(() => '?').join(', ')})`
    db.prepare(sql).run(...names.map((name) => row[name]))
  }
}

/** Who decided about a seed's format when it does not say: as migration 0014 gives a stored format (#282). */
function defaultDecider(status: PatternStatus): FormatDecider | null {
  return status === 'needs-review' ? null : 'user'
}

/** Inserts a seed's rows. `now` is the load time, in the device's time zone. */
export function insertSeed(db: DatabaseSync, data: SeedData, now: Date): void {
  const hasLooks = columnsOf(db, 'categories').has('color_slot')
  const withLook = data.categories.filter((category) => category.look)
  if (!hasLooks && withLook.length) {
    throw new Error(`Categories ${withLook.map((c) => c.name).join(', ')} have a look, but this schema has none.`)
  }

  db.exec('BEGIN')
  try {
    insert(
      db,
      'categories',
      data.categories.map((category) => ({
        id: category.id,
        name: category.name,
        is_favorite: category.favorite ? 1 : 0,
        ...(hasLooks
          ? { icon: category.look?.icon ?? null, color_slot: category.look?.slot ?? UNASSIGNED_COLOR_SLOT }
          : {}),
      }))
    )
    insert(
      db,
      'merchants',
      data.merchants.map(({ id, name }) => ({ id, name }))
    )
    insert(
      db,
      'merchant_category_groups',
      data.merchants
        .filter((merchant) => merchant.categoryId !== undefined)
        .map((merchant) => ({ merchant_id: merchant.id, category_id: merchant.categoryId ?? null }))
    )

    insert(
      db,
      'merchant_aliases',
      data.merchants.flatMap(({ id, otherNames = [] }) =>
        otherNames.map((aliasKey) => ({ alias_key: aliasKey, merchant_id: id, created_at: seconds(now) }))
      )
    )

    const statementRows = (data.statements ?? []).map((statement) => {
      const dates = data.transactions
        .filter((txn) => txn.statementId === statement.id)
        .map((txn) => resolveDate(txn.at, now))
      const times = dates.map((date) => seconds(date))
      return {
        id: statement.id,
        template_id: statement.templateId,
        template_name: statement.templateName,
        bank: statement.bank,
        account: statement.account,
        file_name: statement.fileName,
        period_start: times.length ? Math.min(...times) : null,
        period_end: times.length ? Math.max(...times) : null,
        row_count: dates.length,
        inserted_count: dates.length,
        duplicate_count: 0,
        imported_at: seconds(now),
      }
    })
    insert(db, 'statement_imports', statementRows)
    insert(
      db,
      'statement_templates',
      (data.templates ?? []).map(({ id, template }) => ({
        id,
        name: template.name,
        bank: template.bank,
        definition: JSON.stringify({ ...template, id: String(id) }),
        created_at: seconds(now),
        updated_at: seconds(now),
      }))
    )

    insert(
      db,
      'transactions',
      data.transactions.map((txn) => {
        const at = seconds(resolveDate(txn.at, now))
        if (txn.source === 'statement' && txn.statementId === undefined) {
          throw new Error(`Transaction ${txn.id} comes from a statement: give it a statementId.`)
        }
        return {
          id: txn.id,
          // No message text in seeds: an SMS expense has no sms_messages row, so sms_id and source_id are NULL.
          sms_id: null,
          amount: txn.amount,
          currency: 'INR',
          type: txn.type ?? 'debit',
          description: null,
          category_id: txn.categoryId,
          merchant_id: txn.merchantId,
          occurred_at: at,
          source: txn.source,
          source_id: txn.source === 'statement' ? (txn.statementId ?? null) : null,
          bank: txn.bank ?? null,
          account: txn.account ?? null,
          ref_number: txn.reference ?? null,
          parent_id: null,
          is_transfer: txn.isTransfer ? 1 : 0,
          deleted_at: txn.deleted ? at : null,
          created_at: at,
          updated_at: at,
        }
      })
    )
    const hasDeciders = columnsOf(db, 'patterns').has('decided_by')
    insert(
      db,
      'patterns',
      (data.formats ?? []).map(({ id, template, status, type, decidedBy }) => {
        const groupingPattern = normalizeSMSTemplate(template.replace('<AMT>', '480.00').replace('<MERCHANT>', 'SHOP'))
        return {
          id,
          name: murmurHash32(groupingPattern),
          grouping_pattern: groupingPattern,
          extraction_pattern: template,
          type: type ?? formatDirection(template) ?? 'debit',
          status,
          ...(hasDeciders ? { decided_by: decidedBy === undefined ? defaultDecider(status) : decidedBy } : {}),
          is_active: 1,
          usage_count: 0,
          normalizer_version: NORMALIZER_VERSION,
          created_at: seconds(now),
          updated_at: seconds(now),
        }
      })
    )
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export interface BuildOptions {
  /** Load time, in the device's time zone. */
  now: Date
  /** Apply migrations up to this tag (or its number). Default: the seed's defaultAt, else all. */
  at?: string
  /** Default: the app's (src/drizzle). */
  migrations?: Migration[]
}

/** Writes a new database file for a seed. Returns the migrations applied. */
export function buildDatabase(file: string, seed: Seed, { now, at, migrations }: BuildOptions): Migration[] {
  const applied = migrationsUpTo(migrations ?? readMigrations(), at ?? seed.defaultAt)
  const db = new DatabaseSync(file)
  try {
    applyMigrations(db, applied)
    insertSeed(db, seedData(seed, now), now)
  } finally {
    db.close()
  }
  return applied
}
