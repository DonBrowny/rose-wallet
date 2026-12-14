import {
  merchantAliases,
  merchantCategoryGroups,
  merchants,
  statementImports,
  TRANSACTION_TYPE,
  transactions,
  type TransactionType,
} from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { ParsedStatementRow } from '@/utils/statement/types'
import { asc } from 'drizzle-orm'
import {
  commitStatementImport,
  importStatement,
  planStatementImport,
  type StatementImportInput,
} from './import-statement'

// Synthetic statements only: names, refs and amounts are made up.
const TEMPLATE = { id: 'example-bank', name: 'Example Bank', bank: 'Example Bank' }
const OPTIONS = { encryptNarration: (plain: string) => plain }

function row(date: string, amount: number, narration: string, type: TransactionType = 'debit') {
  return { date, amount, narration, type, ref: '' }
}

function statement(rows: Omit<ParsedStatementRow, 'rowIndex'>[]): StatementImportInput {
  return {
    template: TEMPLATE,
    fileName: 'statement.xls',
    rows: rows.map((r, index) => ({ ...r, rowIndex: index + 10 })),
    meta: { accountNumber: '4321' },
  }
}

// No reference, so a match can only come from the fallback rule
const CITY_BOOKS = row('2026-03-20', 2000, 'POS 1234XXXXXX5678 CITY BOOKS')
const RIVER_CAFE = row('2026-03-21', 350, 'POS 1234XXXXXX5678 RIVER CAFE')
const NEW_ROW = row('2026-03-22', 75, 'UPI/DR/412345678901/SUNRISE DAIRY/EXMP/payee@okexmp/Payment')

describe('statement import plan and review', () => {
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

  async function addMerchant(name: string): Promise<number> {
    const [created] = await db.insert(merchants).values({ name }).returning({ id: merchants.id })
    return created.id
  }

  /** An SMS transaction with no reference and no account: the statement can only match it weakly. */
  async function addSms(amount: number, day: number, merchantId: number | null): Promise<number> {
    const [created] = await db
      .insert(transactions)
      .values({
        amount,
        type: TRANSACTION_TYPE.Debit,
        source: 'sms',
        sourceId: 1,
        occurredAt: new Date(2026, 2, day, 9, 30),
        merchantId,
      })
      .returning({ id: transactions.id })
    return created.id
  }

  async function tableSizes() {
    return {
      transactions: (await db.select().from(transactions)).length,
      merchants: (await db.select().from(merchants)).length,
      aliases: (await db.select().from(merchantAliases)).length,
      categoryLinks: (await db.select().from(merchantCategoryGroups)).length,
      imports: (await db.select().from(statementImports)).length,
    }
  }

  it('writes nothing while planning', async () => {
    await addMerchant('City Books') // found by name: the commit would add its alias, the plan must not
    await addSms(350, 21, null)
    const before = await tableSizes()

    const plan = await planStatementImport(db, statement([CITY_BOOKS, RIVER_CAFE, NEW_ROW]))

    expect(await tableSizes()).toEqual(before)
    expect(plan.summary).toEqual({
      rowCount: 3,
      inserts: 2,
      duplicates: { ref: 0, strong: 0, weak: 1, possible: 0 },
      toReview: 1,
      warnings: 0,
      newMerchants: 1,
    })
    expect(plan.rows.map((r) => r.rowIndex)).toEqual([10, 11, 12])
  })

  it('commits a plan with no answers the same way importStatement does', async () => {
    const smsId = await addSms(350, 21, null)
    const input = statement([CITY_BOOKS, RIVER_CAFE, NEW_ROW])

    const plan = await planStatementImport(db, input)
    const result = await commitStatementImport(db, plan, {}, OPTIONS)

    if (result.status !== 'committed') throw new Error('expected a commit')
    expect(result.report).toMatchObject({ rowCount: 3, inserted: 2, separated: 0 })
    expect(result.report.rows[1]).toMatchObject({ kind: 'duplicate', existingId: smsId, needsReview: true })
    expect((await importStatement(db, input, OPTIONS)).inserted).toBe(0)
  })

  it('links a weak match without review when both rows have the same merchant', async () => {
    const cityBooks = await addMerchant('City Books')
    const smsId = await addSms(2000, 20, cityBooks)

    const plan = await planStatementImport(db, statement([CITY_BOOKS]))

    expect(plan.rows[0]).toMatchObject({ kind: 'duplicate', existingId: smsId, confidence: 'weak', needsReview: false })
    expect(plan.summary.toReview).toBe(0)
  })

  it('marks a weak match for review when the merchants differ or one is missing', async () => {
    const otherShop = await addMerchant('Other Shop')
    await addSms(2000, 20, otherShop)
    await addSms(350, 21, null)

    const plan = await planStatementImport(db, statement([CITY_BOOKS, RIVER_CAFE]))

    expect(plan.rows.map((r) => r.kind === 'duplicate' && r.needsReview)).toEqual([true, true])
    expect(plan.summary.toReview).toBe(2)
  })

  it('never reviews ref or strong matches', async () => {
    const input = statement([CITY_BOOKS, NEW_ROW])
    await importStatement(db, input, OPTIONS)

    const plan = await planStatementImport(db, input)

    expect(plan.rows.map((r) => r.kind === 'duplicate' && [r.confidence, r.needsReview])).toEqual([
      ['strong', false],
      ['ref', false],
    ])
  })

  it('inserts a reviewed match marked as different, and links the unanswered one', async () => {
    const separateFrom = await addSms(2000, 20, null)
    const linkedTo = await addSms(350, 21, null)

    const plan = await planStatementImport(db, statement([CITY_BOOKS, RIVER_CAFE]))
    const result = await commitStatementImport(db, plan, { separate: [0] }, OPTIONS)

    if (result.status !== 'committed') throw new Error('expected a commit')
    expect(result.report).toMatchObject({
      inserted: 1,
      separated: 1,
      duplicates: { ref: 0, strong: 0, weak: 1, possible: 0 },
    })
    expect(result.report.rows[0]).toMatchObject({ kind: 'insert', separatedFrom: separateFrom, rowIndex: 10 })
    expect(result.report.rows[1]).toMatchObject({ kind: 'duplicate', existingId: linkedTo })
    expect(await db.select({ source: transactions.source }).from(transactions).orderBy(asc(transactions.id))).toEqual([
      { source: 'sms' },
      { source: 'sms' },
      { source: 'statement' },
    ])
  })

  it('keeps a separated row separate on the next import of the same file', async () => {
    await addSms(2000, 20, null)
    const input = statement([CITY_BOOKS])
    const plan = await planStatementImport(db, input)
    await commitStatementImport(db, plan, { separate: [0] }, OPTIONS)

    const again = await planStatementImport(db, input)

    // The statement's own row is now a strong match for itself
    expect(again.rows[0]).toMatchObject({ kind: 'duplicate', confidence: 'strong', needsReview: false })
  })

  it('reports rows that changed between plan and commit, and writes nothing', async () => {
    const plan = await planStatementImport(db, statement([CITY_BOOKS, RIVER_CAFE]))
    // An SMS for the same payment is saved while the user looks at the summary
    await addSms(350, 21, null)
    const before = await tableSizes()

    const result = await commitStatementImport(db, plan, {}, OPTIONS)

    expect(result).toEqual({ status: 'stale', changedRows: [1] })
    expect(await tableSizes()).toEqual(before)
  })

  it('rejects an answer for a row that was not marked for review, and writes nothing', async () => {
    const plan = await planStatementImport(db, statement([CITY_BOOKS]))

    await expect(commitStatementImport(db, plan, { separate: [0] }, OPTIONS)).rejects.toThrow(
      'not a match marked for review'
    )
    expect(await tableSizes()).toMatchObject({ transactions: 0, imports: 0 })
  })
})
