import {
  categories,
  merchantAliases,
  merchantCategoryGroups,
  merchants,
  screenshots,
  statementImports,
  TRANSACTION_TYPE,
  transactions,
  type TransactionType,
} from '@/db/schema'
import { setMerchantCategory } from '@/services/database/merchant-category-groups-repository'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { ParsedStatementRow } from '@/utils/statement/types'
import { asc, eq } from 'drizzle-orm'
import { importStatement, type StatementImportInput } from './import-statement'
import { undoStatementImport } from './undo-statement-import'

// Synthetic statements only: names, refs and amounts are made up.
const TEMPLATE = { id: 'example-bank', name: 'Example Bank', bank: 'Example Bank' }
const OPTIONS = { encryptNarration: (plain: string) => plain }

function upi(ref: string, name: string): string {
  return `UPI/DR/${ref}/${name}/EXMP/payee@okexmp/Payment`
}

function row(date: string, amount: number, narration: string, type: TransactionType = 'debit', ref = '') {
  return { date, amount, narration, type, ref }
}

function statement(
  fileName: string,
  rows: Omit<ParsedStatementRow, 'rowIndex'>[],
  accountNumber = '4321'
): StatementImportInput {
  return {
    template: TEMPLATE,
    fileName,
    rows: rows.map((r, index) => ({ ...r, rowIndex: index + 10 })),
    meta: { accountNumber },
  }
}

const MARCH = statement('march.xls', [
  row('2026-03-02', 120, upi('412345678901', 'SUNRISE DAIRY')),
  row('2026-03-05', 450.5, upi('412345678902', 'GREEN GROCERS')),
  row('2026-03-05', 450.5, upi('412345678903', 'GREEN GROCERS')),
  row('2026-03-20', 2000, 'POS 1234XXXXXX5678 CITY BOOKS'),
  row('2026-03-31', 50000, 'NEFT CR-EXMP0000001-EXAMPLE EMPLOYER LTD-EXMPN52026033100001', 'credit'),
])

// Overlaps MARCH from the 20th.
const MARCH_APRIL = statement('march-april.xls', [
  row('2026-03-20', 2000, 'POS 1234XXXXXX5678 CITY BOOKS'),
  row('2026-03-31', 50000, 'NEFT CR-EXMP0000001-EXAMPLE EMPLOYER LTD-EXMPN52026033100001', 'credit'),
  row('2026-04-03', 120, upi('412345678904', 'SUNRISE DAIRY')),
  row('2026-04-09', 999, upi('412345678905', 'RIVER CAFE')),
])

describe('importStatement', () => {
  let dbFile: string
  let local: LocalSqliteDb
  let db: LocalSqliteDb['db']

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
    db = local.db
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  function allTransactions() {
    return db.select().from(transactions).orderBy(asc(transactions.id))
  }

  async function addCategory(name: string): Promise<number> {
    const [created] = await db.insert(categories).values({ name }).returning({ id: categories.id })
    return created.id
  }

  async function addMerchant(name: string): Promise<number> {
    const [created] = await db.insert(merchants).values({ name }).returning({ id: merchants.id })
    return created.id
  }

  describe('acceptance', () => {
    it('inserts nothing when the same file is imported twice', async () => {
      const first = await importStatement(db, MARCH, OPTIONS)
      const second = await importStatement(db, MARCH, OPTIONS)

      expect(first.inserted).toBe(5)
      expect(second.inserted).toBe(0)
      expect(second.duplicates).toEqual({ ref: 3, strong: 2, weak: 0, possible: 0 })
      expect(await allTransactions()).toHaveLength(5)
    })

    it('inserts each transaction once across two files with overlapping periods', async () => {
      await importStatement(db, MARCH, OPTIONS)
      const second = await importStatement(db, MARCH_APRIL, OPTIONS)

      expect(second.inserted).toBe(2)
      expect(second.duplicates).toEqual({ ref: 0, strong: 2, weak: 0, possible: 0 })
      expect(await allTransactions()).toHaveLength(7)
    })

    it('inserts nothing for a row that matches an SMS transaction, and fills only its blanks', async () => {
      const categoryId = await addCategory('Groceries')
      const merchantId = await addMerchant('Sunrise Dairy')
      const [sms] = await db
        .insert(transactions)
        .values({
          amount: 120,
          type: TRANSACTION_TYPE.Debit,
          source: 'sms',
          sourceId: 77,
          occurredAt: new Date(2026, 2, 2, 8, 41),
          description: 'from sms',
          merchantId,
          categoryId,
          bank: 'Bank From Sms',
          refNumber: '412345678901',
        })
        .returning()

      const report = await importStatement(db, statement('one.xls', [MARCH.rows[0]]), OPTIONS)

      expect(report.inserted).toBe(0)
      expect(report.rows[0]).toMatchObject({ kind: 'duplicate', existingId: sms.id, confidence: 'ref' })
      const [after] = await allTransactions()
      expect(after).toMatchObject({
        id: sms.id,
        source: 'sms',
        sourceId: 77,
        description: 'from sms',
        merchantId,
        categoryId,
        bank: 'Bank From Sms',
        refNumber: '412345678901',
        account: '4321',
      })
    })

    it('does not re-create a soft-deleted transaction', async () => {
      await importStatement(db, MARCH, OPTIONS)
      const [deleted] = await allTransactions()
      await db.update(transactions).set({ deletedAt: new Date() }).where(eq(transactions.id, deleted.id))

      const again = await importStatement(db, MARCH, OPTIONS)

      expect(again.inserted).toBe(0)
      expect(again.rows[0]).toMatchObject({ kind: 'duplicate', existingId: deleted.id })
      expect(await allTransactions()).toHaveLength(5)
    })

    it('inserts the rows again after undo and a re-import', async () => {
      const first = await importStatement(db, MARCH, OPTIONS)

      expect(await undoStatementImport(db, first.importId)).toBe(5)
      expect(await allTransactions()).toHaveLength(0)
      expect(await db.select().from(statementImports)).toHaveLength(0)

      const again = await importStatement(db, MARCH, OPTIONS)
      expect(again.inserted).toBe(5)
      expect(await allTransactions()).toHaveLength(5)
    })

    it('categorizes rows with a known alias once their merchant has a category', async () => {
      const first = await importStatement(db, MARCH, OPTIONS)
      const dairy = first.uncategorizedMerchants.find((m) => m.name === 'Sunrise Dairy')!
      const groceries = await addCategory('Groceries')

      await setMerchantCategory(db, dairy.merchantId, groceries)
      const second = await importStatement(db, MARCH_APRIL, OPTIONS)

      const april = second.rows.find((r) => r.rowIndex === 12)
      expect(april).toMatchObject({ kind: 'insert', merchantId: dairy.merchantId, categoryId: groceries })
      expect(second.uncategorizedMerchants.map((m) => m.name)).toEqual(['River Cafe'])
    })
  })

  it('links its row to an expense that a screenshot brought, which keeps its values and its screenshot', async () => {
    const [{ id }] = await db
      .insert(transactions)
      .values({
        amount: 120,
        type: TRANSACTION_TYPE.Debit,
        source: 'screenshot',
        merchantId: await addMerchant('Milk'),
        categoryId: await addCategory('Groceries'),
        occurredAt: new Date(2026, 2, 2, 18, 40),
        refNumber: '412345678901',
      })
      .returning()
    const box = { x: 0, y: 0, width: 1, height: 1 }
    await db
      .insert(screenshots)
      .values({ transactionId: id, file: 'a', width: 1, height: 1, crop: box, marks: {}, reading: '', app: 'gpay' })
    const [before] = await allTransactions()

    const report = await importStatement(db, MARCH, OPTIONS)
    expect(report).toMatchObject({ inserted: 4, duplicates: { ref: 1 } })
    const [after, ...others] = await allTransactions()
    expect(others).toHaveLength(4)
    const { updatedAt } = after
    expect(after).toEqual({ ...before, bank: 'Example Bank', account: '4321', updatedAt })

    await undoStatementImport(db, report.importId)
    expect(await allTransactions()).toEqual([after])
    expect(await db.select().from(screenshots)).toMatchObject([{ transactionId: id, file: 'a' }])
  })

  describe('written rows', () => {
    it('stores source, import id, local-noon date, bank, account, ref and the narration', async () => {
      const encrypt = jest.fn((plain: string) => `enc:${plain}`)
      const report = await importStatement(db, MARCH, { encryptNarration: encrypt })

      const [first, , , pos, salary] = await allTransactions()
      expect(first).toMatchObject({
        source: 'statement',
        sourceId: report.importId,
        occurredAt: new Date(2026, 2, 2, 12),
        bank: 'Example Bank',
        account: '4321',
        refNumber: '412345678901',
        description: `enc:${MARCH.rows[0].narration}`,
        type: 'debit',
        amount: 120,
        parentId: null,
        deletedAt: null,
      })
      expect(pos.refNumber).toBeNull()
      expect(salary).toMatchObject({ type: 'credit', amount: 50000, refNumber: 'EXMPN52026033100001' })
      expect(encrypt).toHaveBeenCalledTimes(5)
    })

    it('takes the ref column before the narration', async () => {
      await importStatement(
        db,
        statement('ref.xls', [
          row('2026-03-02', 120, upi('412345678901', 'SUNRISE DAIRY'), 'debit', '000412345678999'),
        ]),
        OPTIONS
      )

      const [stored] = await allTransactions()
      expect(stored.refNumber).toBe('412345678999')
    })

    it('records the import with its period and counts', async () => {
      await importStatement(db, MARCH, OPTIONS)
      const report = await importStatement(db, MARCH_APRIL, OPTIONS)

      const [record] = await db.select().from(statementImports).where(eq(statementImports.id, report.importId))
      expect(record).toMatchObject({
        templateId: 'example-bank',
        templateName: 'Example Bank',
        bank: 'Example Bank',
        account: '4321',
        fileName: 'march-april.xls',
        periodStart: new Date(2026, 2, 20, 12),
        periodEnd: new Date(2026, 3, 9, 12),
        rowCount: 4,
        insertedCount: 2,
        duplicateCount: 2,
      })
    })

    it('records an empty import without writing transactions', async () => {
      const report = await importStatement(db, statement('empty.xls', []), OPTIONS)

      expect(report).toMatchObject({ rowCount: 0, inserted: 0, rows: [], uncategorizedMerchants: [] })
      expect(await db.select().from(statementImports)).toHaveLength(1)
    })

    it('removes the import row when writing fails', async () => {
      const failing = {
        encryptNarration: () => {
          throw new Error('no key')
        },
      }

      await expect(importStatement(db, MARCH, failing)).rejects.toThrow('no key')
      expect(await db.select().from(statementImports)).toHaveLength(0)
      expect(await allTransactions()).toHaveLength(0)
      expect(await db.select().from(merchants)).toHaveLength(0)
    })
  })

  describe('merchants', () => {
    it('creates one merchant per new key, with the key as its alias and no category', async () => {
      await importStatement(db, MARCH, OPTIONS)

      const names = (await db.select().from(merchants).orderBy(asc(merchants.id))).map((m) => m.name)
      expect(names).toEqual(['Sunrise Dairy', 'Green Grocers', 'City Books', 'Example Employer Ltd'])
      const keys = (await db.select().from(merchantAliases)).map((a) => a.aliasKey).sort()
      expect(keys).toEqual(['city books', 'example employer ltd', 'green grocers', 'sunrise dairy'])
      expect(await db.select().from(merchantCategoryGroups)).toHaveLength(0)
    })

    it('uses an alias and its merchant category', async () => {
      const merchantId = await addMerchant('Rajan Dairy')
      const categoryId = await addCategory('Groceries')
      await db.insert(merchantAliases).values({ aliasKey: 'sunrise dairy', merchantId })
      await db.insert(merchantCategoryGroups).values({ merchantId, categoryId })

      const report = await importStatement(db, MARCH, OPTIONS)

      expect(report.rows[0]).toMatchObject({ kind: 'insert', merchantId, categoryId })
    })

    it('reuses a merchant whose name gives the same key, and adds the alias', async () => {
      const merchantId = await addMerchant('Green Grocers')

      const report = await importStatement(db, MARCH, OPTIONS)

      expect(report.rows[1]).toMatchObject({ kind: 'insert', merchantId })
      const [alias] = await db.select().from(merchantAliases).where(eq(merchantAliases.aliasKey, 'green grocers'))
      expect(alias.merchantId).toBe(merchantId)
    })

    it('reports uncategorized merchants with this import’s count and total, largest first', async () => {
      const report = await importStatement(db, MARCH, OPTIONS)

      expect(
        report.uncategorizedMerchants.map(({ name, transactionCount, total }) => [name, transactionCount, total])
      ).toEqual([
        ['City Books', 1, 2000],
        ['Green Grocers', 2, 901],
        ['Sunrise Dairy', 1, 120],
      ])
    })

    it('leaves credits out of the uncategorized merchants: only spending is reviewed', async () => {
      const report = await importStatement(
        db,
        statement('credits.xls', [
          row('2026-03-02', 300, upi('412345678901', 'GREEN GROCERS')),
          row('2026-03-04', 100, upi('412345678902', 'GREEN GROCERS'), 'credit'),
          row('2026-03-31', 50000, 'NEFT CR-EXMP0000001-EXAMPLE EMPLOYER LTD-EXMPN52026033100001', 'credit'),
        ]),
        OPTIONS
      )

      expect(report.inserted).toBe(3)
      expect(
        report.uncategorizedMerchants.map(({ name, transactionCount, total }) => [name, transactionCount, total])
      ).toEqual([['Green Grocers', 1, 300]])
    })

    it('suggests merging a new merchant into a similar existing one', async () => {
      const existing = await addMerchant('Sunrise Dairy Farm')

      const report = await importStatement(
        db,
        statement('cut.xls', [row('2026-03-02', 120, upi('412345678901', 'SUNRISE DAIRY F'))]),
        OPTIONS
      )

      expect(report.mergeSuggestions).toEqual([
        expect.objectContaining({
          name: 'Sunrise Dairy F',
          aliasKey: 'sunrise dairy f',
          suggestions: [
            expect.objectContaining({ merchantId: existing, name: 'Sunrise Dairy Farm', reason: 'prefix' }),
          ],
        }),
      ])
    })
  })

  describe('report', () => {
    it('counts rows with warnings and gives each row its sheet index', async () => {
      await importStatement(db, MARCH, OPTIONS)
      const refund = statement('refund.xls', [row('2026-03-06', 450.5, 'UPI/REF/412345678902/CR', 'credit')])

      const report = await importStatement(db, refund, OPTIONS)

      expect(report.warnings).toBe(1)
      expect(report.rows).toEqual([
        expect.objectContaining({
          kind: 'insert',
          rowIndex: 10,
          warnings: [expect.objectContaining({ kind: 'refund' })],
        }),
      ])
    })
  })
})

describe('undoStatementImport', () => {
  let dbFile: string
  let local: LocalSqliteDb

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  it('keeps sub-transactions as top-level rows and leaves other imports alone', async () => {
    const { db } = local
    const first = await importStatement(db, MARCH, OPTIONS)
    const second = await importStatement(db, MARCH_APRIL, OPTIONS)
    const parent = first.rows[3]
    if (parent.kind !== 'insert') throw new Error('expected an insert')
    const [child] = await db
      .insert(transactions)
      .values({ amount: 400, type: TRANSACTION_TYPE.Debit, source: 'manual', parentId: parent.transactionId })
      .returning()

    await undoStatementImport(db, first.importId)

    const left = await db.select().from(transactions).orderBy(asc(transactions.id))
    expect(left.map((t) => t.sourceId)).toEqual([second.importId, second.importId, null])
    expect(left[2]).toMatchObject({ id: child.id, parentId: null })
  })

  it('throws for an unknown import', async () => {
    await expect(undoStatementImport(local.db, 404)).rejects.toThrow('does not exist')
  })
})
