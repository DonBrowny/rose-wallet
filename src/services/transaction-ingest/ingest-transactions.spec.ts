import { merchants, TRANSACTION_TYPE, transactions } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { asc } from 'drizzle-orm'
import { ingestTransactions, planIngest, type IngestRow } from './ingest-transactions'

// Synthetic rows only. Statement behaviour is covered in import-statement.spec.ts;
// these check the source-agnostic parts.
const OPTIONS = { encryptNarration: (plain: string) => plain }

function smsRow(overrides: Partial<IngestRow> = {}): IngestRow {
  return {
    amount: 120,
    type: TRANSACTION_TYPE.Debit,
    occurredAt: new Date(2026, 2, 2, 8, 41),
    narration: 'Rs.120 debited from A/c XX4321 to VPA payee@okexmp',
    merchantName: 'Sunrise Dairy',
    account: '4321',
    ...overrides,
  }
}

describe('ingestTransactions', () => {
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

  it('takes the merchant key from the merchant name when the source gives one', async () => {
    const result = await ingestTransactions(db, { source: 'sms', sourceId: 7, rows: [smsRow()] }, OPTIONS)

    expect(result.rows).toEqual([expect.objectContaining({ kind: 'insert' })])
    expect(await db.select({ name: merchants.name }).from(merchants)).toEqual([{ name: 'Sunrise Dairy' }])
    const [stored] = await db.select().from(transactions)
    expect(stored).toMatchObject({ source: 'sms', sourceId: 7, occurredAt: new Date(2026, 2, 2, 8, 41) })
  })

  it('compares rows by local calendar day, within the window', async () => {
    await ingestTransactions(
      db,
      { source: 'sms', sourceId: 1, rows: [smsRow({ amount: 120 }), smsRow({ amount: 300 })] },
      OPTIONS
    )
    const lateTwoDaysOn = (amount: number) => smsRow({ amount, occurredAt: new Date(2026, 2, 4, 23, 59) })

    const noReview = await ingestTransactions(
      db,
      { source: 'sms', sourceId: 2, rows: [lateTwoDaysOn(120)] },
      { ...OPTIONS, reviewWindowDays: 1 }
    )
    const wide = await ingestTransactions(
      db,
      { source: 'sms', sourceId: 3, rows: [lateTwoDaysOn(300)] },
      { ...OPTIONS, windowDays: 2 }
    )

    expect(noReview.rows[0].kind).toBe('insert')
    expect(wide.rows[0]).toMatchObject({ kind: 'duplicate', existingId: 2, confidence: 'weak' })
  })

  it('asks about a row 2-3 days from an unmatched one: a possible duplicate, even with the same merchant', async () => {
    await ingestTransactions(db, { source: 'sms', sourceId: 1, rows: [smsRow({ amount: 120 })] }, OPTIONS)
    const later = (days: number) => smsRow({ amount: 120, occurredAt: new Date(2026, 2, 2 + days, 10) })

    const plan = await planIngest(db, { source: 'sms', rows: [later(3)] })
    const tooFar = await planIngest(db, { source: 'sms', rows: [later(4)] })

    expect(plan.rows[0]).toMatchObject({ kind: 'duplicate', existingId: 1, confidence: 'possible', needsReview: true })
    expect(tooFar.rows[0].kind).toBe('insert')
  })

  it('ignores sub-transactions as duplicate targets', async () => {
    const [parent] = await db
      .insert(transactions)
      .values({ amount: 1000, type: TRANSACTION_TYPE.Debit, source: 'manual', occurredAt: new Date(2026, 2, 2, 10) })
      .returning()
    await db.insert(transactions).values({
      amount: 120,
      type: TRANSACTION_TYPE.Debit,
      source: 'manual',
      occurredAt: new Date(2026, 2, 2, 10),
      parentId: parent.id,
    })

    const result = await ingestTransactions(db, { source: 'sms', sourceId: 1, rows: [smsRow()] }, OPTIONS)

    expect(result.rows[0].kind).toBe('insert')
  })

  it('inserts large batches and returns every id in order', async () => {
    const rows = Array.from({ length: 120 }, (_, i) =>
      smsRow({ amount: i + 1, occurredAt: new Date(2026, 2, 1 + (i % 28), 10) })
    )

    const result = await ingestTransactions(db, { source: 'sms', sourceId: 1, rows }, OPTIONS)

    const stored = await db.select().from(transactions).orderBy(asc(transactions.id))
    expect(stored).toHaveLength(120)
    result.rows.forEach((row, i) => {
      if (row.kind !== 'insert') throw new Error('expected an insert')
      expect(stored.find((t) => t.id === row.transactionId)?.amount).toBe(i + 1)
    })
  })

  it('does nothing for an empty batch', async () => {
    expect(await ingestTransactions(db, { source: 'sms', sourceId: 1, rows: [] }, OPTIONS)).toEqual({
      rows: [],
      createdMerchantIds: [],
    })
  })
})
