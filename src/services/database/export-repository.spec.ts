import {
  categories,
  merchants,
  statementImports,
  TRANSACTION_TYPE,
  transactions,
  type NewTransaction,
} from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { fetchExportRows } from './export-repository'
import { deleteTransaction } from './transactions-repository'

// Synthetic rows only.
describe('fetchExportRows', () => {
  let dbFile: string
  let local: LocalSqliteDb
  let db: LocalSqliteDb['db']

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
    db = local.db
    await db.insert(categories).values({ id: 1, name: 'Groceries' })
    await db.insert(merchants).values({ id: 1, name: 'Corner Dairy, Pune' })
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  async function addRow(values: Partial<NewTransaction>): Promise<number> {
    const [row] = await db
      .insert(transactions)
      .values({ amount: 100, type: TRANSACTION_TYPE.Debit, categoryId: 1, merchantId: 1, ...values })
      .returning({ id: transactions.id })
    return row.id
  }

  it('returns every counted transaction, money in included, oldest first', async () => {
    await addRow({ amount: 480, occurredAt: new Date(2026, 2, 5, 9, 0), bank: 'HDFC', account: '4412' })
    await addRow({ amount: 85000, type: 'credit', occurredAt: new Date(2026, 2, 1, 10, 0), source: 'sms' })
    await addRow({
      amount: 250,
      categoryId: null,
      merchantId: null,
      occurredAt: new Date(2026, 2, 3),
      source: 'manual',
    })

    expect(await fetchExportRows(db)).toEqual([
      {
        occurredAt: new Date(2026, 2, 1, 10, 0),
        merchantName: 'Corner Dairy, Pune',
        categoryName: 'Groceries',
        amount: 85000,
        type: 'credit',
        source: 'sms',
        bank: null,
        account: null,
      },
      {
        occurredAt: new Date(2026, 2, 3),
        merchantName: null,
        categoryName: null,
        amount: 250,
        type: 'debit',
        source: 'manual',
        bank: null,
        account: null,
      },
      {
        occurredAt: new Date(2026, 2, 5, 9, 0),
        merchantName: 'Corner Dairy, Pune',
        categoryName: 'Groceries',
        amount: 480,
        type: 'debit',
        source: 'sms',
        bank: 'HDFC',
        account: '4412',
      },
    ])
  })

  it('leaves out deleted expenses and transfers between your own accounts', async () => {
    await addRow({ amount: 40, occurredAt: new Date(2026, 2, 4) })
    const deleted = await addRow({ amount: 500, occurredAt: new Date(2026, 2, 5) })
    await addRow({ amount: 700, occurredAt: new Date(2026, 2, 6), isTransfer: true })
    await deleteTransaction(db, deleted)

    expect((await fetchExportRows(db)).map((row) => row.amount)).toEqual([40])
  })

  it("gives a statement row its statement's bank and account when it has none of its own", async () => {
    const [imported] = await db
      .insert(statementImports)
      .values({ templateId: 'sbi', templateName: 'SBI savings', bank: 'SBI', account: '0042', fileName: 'aug.xls' })
      .returning({ id: statementImports.id })
    await addRow({ source: 'statement', sourceId: imported.id, occurredAt: new Date(2026, 2, 1) })
    await addRow({
      source: 'statement',
      sourceId: imported.id,
      bank: 'ICICI',
      account: '9911',
      occurredAt: new Date(2026, 2, 2),
    })
    // An SMS row whose source_id happens to match a statement id is not a statement row.
    await addRow({ source: 'sms', sourceId: imported.id, occurredAt: new Date(2026, 2, 3) })

    expect((await fetchExportRows(db)).map(({ bank, account }) => [bank, account])).toEqual([
      ['SBI', '0042'],
      ['ICICI', '9911'],
      [null, null],
    ])
  })

  it('dates a row without occurred_at by when it was saved', async () => {
    const saved = new Date(2026, 1, 14, 8, 30)
    await addRow({ amount: 1, occurredAt: new Date(2026, 1, 20) })
    await addRow({ amount: 2, occurredAt: null, createdAt: saved })

    expect((await fetchExportRows(db)).map(({ amount, occurredAt }) => [amount, occurredAt])).toEqual([
      [2, saved],
      [1, new Date(2026, 1, 20)],
    ])
  })

  it('returns nothing for an empty database', async () => {
    expect(await fetchExportRows(db)).toEqual([])
  })
})
