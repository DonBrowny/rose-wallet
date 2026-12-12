import {
  merchantAliases,
  merchants,
  statementImports,
  statementTemplates,
  TRANSACTION_SOURCE,
  TRANSACTION_TYPE,
  transactions,
} from '@/db/schema'
import {
  applyMigrations,
  DRIZZLE_DIR,
  listMigrationFiles,
  openLocalSqliteDb,
  removeDbFile,
  tempDbPath,
  type LocalSqliteDb,
} from '@/test-utils/local-sqlite-db'
import { asc, eq } from 'drizzle-orm'
import * as fs from 'fs'
import * as path from 'path'

// Migration 0006 makes transactions multi-source (statement import 1.1, issue #50).
const MULTI_SOURCE_MIGRATION = 6

// Drizzle's `timestamp` mode stores whole seconds.
function toSeconds(iso: string): number {
  return Math.floor(new Date(iso).getTime() / 1000)
}

const SMS_DATE = '2026-03-04T10:15:00Z'
const CREATED = '2026-03-05T08:00:00Z'
const UPDATED = '2026-03-06T09:30:00Z'

describe('multi-source transactions migration (0006)', () => {
  let dbFile: string
  let local: LocalSqliteDb

  function closeDb() {
    local.client.close()
    removeDbFile(dbFile)
  }

  describe('on a database that already holds transactions', () => {
    let smsId: number

    beforeEach(async () => {
      dbFile = tempDbPath()
      // Stop just before 0006 and seed rows in the pre-0006 shape with raw SQL: the
      // Drizzle schema already has the new columns, so its inserts would fail here.
      local = await openLocalSqliteDb(dbFile, { to: MULTI_SOURCE_MIGRATION - 1 })
      const { client } = local

      await client.execute(`INSERT INTO categories (id, name) VALUES (1, 'Groceries')`)
      await client.execute(`INSERT INTO merchants (id, name) VALUES (1, 'Corner Dairy')`)
      const sms = await client.execute({
        sql: `INSERT INTO sms_messages (sender, body, date_time) VALUES ('VM-TESTBK', 'Rs.120 debited', ?) RETURNING id`,
        args: [toSeconds(SMS_DATE)],
      })
      smsId = Number(sms.rows[0].id)

      const insertTxn = `INSERT INTO transactions
        (id, sms_id, amount, currency, type, description, category_id, merchant_id, created_at, updated_at)
        VALUES (?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?)`
      // 1: the normal case, linked to an SMS.
      await client.execute({
        sql: insertTxn,
        args: [1, smsId, 120, 'debit', null, 1, 1, toSeconds(CREATED), toSeconds(UPDATED)],
      })
      // 2: no SMS. No current code path writes one, but the column has always been nullable.
      await client.execute({
        sql: insertTxn,
        args: [2, null, 45.5, 'credit', 'cash refund', null, null, toSeconds(CREATED), toSeconds(UPDATED)],
      })
      // 3: sms_id points at an SMS that no longer exists. Foreign keys are on in the app
      // too, so this should not happen; seeded only to cover the backfill's fallback.
      await client.execute('PRAGMA foreign_keys = OFF')
      await client.execute({
        sql: insertTxn,
        args: [3, 9999, 10, 'debit', null, null, null, toSeconds(CREATED), toSeconds(UPDATED)],
      })
      await client.execute('PRAGMA foreign_keys = ON')

      await applyMigrations(client, { from: MULTI_SOURCE_MIGRATION })
    })

    afterEach(closeDb)

    async function rowsById() {
      return local.db.select().from(transactions).orderBy(asc(transactions.id))
    }

    it('backfills an SMS transaction from its SMS: source sms, source_id = sms_id, occurred_at = SMS time', async () => {
      const [row] = await rowsById()

      expect(row.source).toBe(TRANSACTION_SOURCE.Sms)
      expect(row.sourceId).toBe(smsId)
      expect(row.occurredAt).toEqual(new Date(SMS_DATE))
    })

    it('marks a transaction with no SMS as manual and dates it by created_at', async () => {
      const row = (await rowsById())[1]

      expect(row.source).toBe(TRANSACTION_SOURCE.Manual)
      expect(row.sourceId).toBeNull()
      expect(row.occurredAt).toEqual(new Date(CREATED))
    })

    it('falls back to created_at when the linked SMS row is missing', async () => {
      const row = (await rowsById())[2]

      expect(row.source).toBe(TRANSACTION_SOURCE.Sms)
      expect(row.sourceId).toBe(9999)
      expect(row.occurredAt).toEqual(new Date(CREATED))
    })

    it('leaves every row with an occurred_at', async () => {
      const rows = await rowsById()

      expect(rows).toHaveLength(3)
      expect(rows.every((r) => r.occurredAt instanceof Date)).toBe(true)
    })

    it('gives the other new columns their defaults', async () => {
      for (const row of await rowsById()) {
        expect(row).toMatchObject({
          bank: null,
          account: null,
          refNumber: null,
          parentId: null,
          isTransfer: false,
          deletedAt: null,
        })
      }
    })

    it('keeps the existing columns unchanged', async () => {
      const [sms, manual] = await rowsById()

      expect(sms).toMatchObject({
        id: 1,
        smsId,
        amount: 120,
        currency: 'INR',
        type: TRANSACTION_TYPE.Debit,
        description: null,
        categoryId: 1,
        merchantId: 1,
        createdAt: new Date(CREATED),
        updatedAt: new Date(UPDATED),
      })
      expect(manual).toMatchObject({
        id: 2,
        smsId: null,
        amount: 45.5,
        type: TRANSACTION_TYPE.Credit,
        description: 'cash refund',
      })
    })
  })

  describe('on a new database', () => {
    beforeEach(async () => {
      dbFile = tempDbPath()
      local = await openLocalSqliteDb(dbFile)
    })

    afterEach(closeDb)

    it('defaults a transaction written the pre-0006 way to source sms, not a transfer', async () => {
      // Same fields the current SMS save path writes; the new columns are left out.
      const [row] = await local.db
        .insert(transactions)
        .values({ amount: 99, type: TRANSACTION_TYPE.Debit, currency: 'INR' })
        .returning()

      expect(row.source).toBe(TRANSACTION_SOURCE.Sms)
      expect(row.isTransfer).toBe(false)
      expect(row.occurredAt).toBeNull()
      expect(row.deletedAt).toBeNull()
    })

    it('stores a statement transaction with a parent sub-transaction', async () => {
      const [imported] = await local.db
        .insert(statementImports)
        .values({ templateId: 'default-test-bank', templateName: 'Test Bank savings', fileName: 'stmt.csv' })
        .returning()
      const occurredAt = new Date('2026-04-01T00:00:00Z')
      const [parent] = await local.db
        .insert(transactions)
        .values({
          amount: 1000,
          type: TRANSACTION_TYPE.Debit,
          source: TRANSACTION_SOURCE.Statement,
          sourceId: imported.id,
          occurredAt,
          bank: 'Test Bank',
          account: '4321',
          refNumber: '512345678901',
          description: 'ATM WDL TEST BRANCH',
        })
        .returning()
      const [child] = await local.db
        .insert(transactions)
        .values({ amount: 400, type: TRANSACTION_TYPE.Debit, source: TRANSACTION_SOURCE.Manual, parentId: parent.id })
        .returning()

      expect(parent).toMatchObject({
        source: 'statement',
        sourceId: imported.id,
        occurredAt,
        refNumber: '512345678901',
      })
      expect(child.parentId).toBe(parent.id)
      expect(imported).toMatchObject({ rowCount: 0, insertedCount: 0, duplicateCount: 0 })
      expect(imported.importedAt).toBeInstanceOf(Date)
    })

    it('stores a user statement template', async () => {
      const definition = JSON.stringify({ headers: { date: 'Txn Date' } })
      const [template] = await local.db
        .insert(statementTemplates)
        .values({ name: 'My bank', bank: 'Test Bank', definition })
        .returning()

      expect(template.definition).toBe(definition)
      expect(template.createdAt).toBeInstanceOf(Date)
    })

    it('maps several spellings to one merchant and rejects a duplicate alias_key', async () => {
      const [merchant] = await local.db.insert(merchants).values({ name: 'Corner Dairy' }).returning()
      await local.db.insert(merchantAliases).values([
        { aliasKey: 'corner da', merchantId: merchant.id },
        { aliasKey: 'corner dairy', merchantId: merchant.id },
      ])

      const aliases = await local.db.select().from(merchantAliases).where(eq(merchantAliases.merchantId, merchant.id))
      expect(aliases.map((a) => a.aliasKey).sort()).toEqual(['corner da', 'corner dairy'])

      await expect(
        local.db.insert(merchantAliases).values({ aliasKey: 'corner da', merchantId: merchant.id })
      ).rejects.toThrow()
    })

    it('indexes occurred_at and ref_number', async () => {
      const result = await local.client.execute(`PRAGMA index_list('transactions')`)
      const names = result.rows.map((r) => r.name)

      expect(names).toEqual(expect.arrayContaining(['transactions_occurred_at_idx', 'transactions_ref_number_idx']))
    })
  })

  it('only adds columns, tables and indexes, plus the backfill updates', () => {
    const [file] = listMigrationFiles({ from: MULTI_SOURCE_MIGRATION, to: MULTI_SOURCE_MIGRATION })
    const statements = fs
      .readFileSync(path.join(DRIZZLE_DIR, file), 'utf-8')
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter(Boolean)

    const additive =
      /^(CREATE TABLE `\w+`|CREATE (UNIQUE )?INDEX|ALTER TABLE `\w+` ADD `\w+`|UPDATE `transactions` SET)/
    for (const statement of statements) {
      expect(statement).toMatch(additive)
    }
  })
})
