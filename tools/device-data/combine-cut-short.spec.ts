// What a combine that Android stops halfway leaves behind, and that doing it again finishes it. It runs on the app's own
// Drizzle driver, whose transactions end at the first await: what was written before the stop stays written.
import * as schema from '@/db/schema'
import { mergeMerchants, renameMerchant } from '@/services/database/merchant-aliases-repository'
import { fetchMerchantOverviews } from '@/services/database/merchant-overviews-repository'
import { getExpenseStats } from '@/services/database/transactions-repository'
import { loadKnownMerchants } from '@/services/transaction-ingest/known-merchants'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import { DatabaseSync } from 'node:sqlite'
import { applyMigrations, readMigrations } from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'

const SWIGGY = 1
const INSTAMART = 2

let db: DatabaseSync

/** The app's database, which stops at the write number `stopAt`, as if the app were killed before it. */
function open(stopAt = Infinity) {
  let writes = 0
  const sqlite = expoSqliteOn(db)
  const prepareSync: typeof sqlite.prepareSync = (sql) => {
    if (/^(insert|update|delete)/i.test(sql) && ++writes > stopAt) throw new Error('killed')
    return sqlite.prepareSync(sql)
  }
  return { app: drizzle({ ...sqlite, prepareSync } as never, { schema }), writes: () => writes }
}

beforeEach(() => {
  db = new DatabaseSync(':memory:')
  applyMigrations(db, readMigrations())
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(`
    INSERT INTO categories (id, name) VALUES (1, 'Food'), (2, 'Groceries');
    INSERT INTO merchants (id, name, always_ask) VALUES (${SWIGGY}, 'Swiggy', 0), (${INSTAMART}, 'SWIGGY INSTAMART', 1);
    INSERT INTO merchant_aliases (alias_key, merchant_id, created_at) VALUES ('instamart blr', ${INSTAMART}, 0);
    INSERT INTO merchant_alias_rejections (alias_key, merchant_id, created_at)
      VALUES ('swiggy instamart', ${SWIGGY}, 0), ('swiggy genie', ${INSTAMART}, 0);
    INSERT INTO merchant_category_groups (merchant_id, category_id) VALUES (${INSTAMART}, 2);
    INSERT INTO transactions (amount, type, merchant_id, category_id, occurred_at, created_at, updated_at) VALUES
      (100, 'debit', ${SWIGGY}, 1, 0, 0, 0), (20, 'debit', ${INSTAMART}, 2, 0, 0, 0), (3, 'debit', ${INSTAMART}, NULL, 0, 0, 0);
  `)
})

afterEach(() => db.close())

const TABLES = [
  'merchants',
  'merchant_aliases',
  'merchant_alias_rejections',
  'merchant_category_groups',
  'transactions',
]

/** Every table, without the ids and times that say only when a row was written. */
function ledger() {
  return TABLES.map((table) =>
    (db.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[])
      .map(({ id, created_at: _, ...row }) => JSON.stringify(table === 'merchants' ? { id, ...row } : row))
      .sort()
  )
}

async function combine(app: ReturnType<typeof open>['app'], name?: string) {
  if (name) await renameMerchant(app, SWIGGY, name)
  await mergeMerchants(app, SWIGGY, INSTAMART)
}

describe.each([
  ['chosen from the list', undefined],
  ['by a rename to the other’s name', 'Swiggy Instamart'],
])('a combine %s', (_, name) => {
  it('can stop before any write, loses nothing, and finishes when it is done again', async () => {
    const start = ledger()
    const whole = open()
    await combine(whole.app, name)
    const finished = ledger()
    const writes = whole.writes()
    expect(writes).toBeGreaterThan(8)

    for (let stopAt = 0; stopAt < writes; stopAt++) {
      db.close()
      db = new DatabaseSync(':memory:')
      applyMigrations(db, readMigrations())
      restore(start)
      await expect(combine(open(stopAt).app, name)).rejects.toThrow('killed')

      const { app } = open()
      expect(await getExpenseStats(app)).toEqual({ total: 123, count: 3 })
      // Both are still in Settings › Merchants, so the user can combine them again.
      const listed = await fetchMerchantOverviews(app)
      expect(listed.map(({ id }) => id).sort()).toEqual([SWIGGY, INSTAMART])
      expect(listed.reduce((count, merchant) => count + merchant.count, 0)).toBe(3)
      // New spends find one of the two meanwhile.
      const known = await loadKnownMerchants(app)
      for (const key of ['swiggy', 'swiggy instamart', 'instamart blr']) expect(known.find(key)).not.toBeNull()

      await mergeMerchants(app, SWIGGY, INSTAMART)
      if (name && stopAt < 2) await renameMerchant(app, SWIGGY, name)
      expect(ledger()).toEqual(finished)
    }
  })
})

/** Puts back the rows ledger() gave. */
function restore(rows: string[][]) {
  db.exec("PRAGMA foreign_keys = OFF; INSERT INTO categories (id, name) VALUES (1, 'Food'), (2, 'Groceries');")
  rows.forEach((table, index) => {
    for (const row of table.map((json) => JSON.parse(json) as Record<string, string | number | null>)) {
      const times =
        TABLES[index].startsWith('merchant_alias') || TABLES[index] === 'transactions' ? { created_at: 0 } : {}
      const all = { ...row, ...times }
      const columns = Object.keys(all)
      db.prepare(
        `INSERT INTO ${TABLES[index]} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`
      ).run(...Object.values(all))
    }
  })
  db.exec('PRAGMA foreign_keys = ON')
}
