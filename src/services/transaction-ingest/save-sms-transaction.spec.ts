import {
  categories,
  merchantCategoryGroups,
  merchants,
  smsMessages,
  TRANSACTION_TYPE,
  transactions,
  type NewTransaction,
} from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { asc, eq } from 'drizzle-orm'
import { commitSmsSave, planSmsSave, saveSmsTransaction, undoSmsSave, type SmsSaveInput } from './save-sms-transaction'

// Synthetic SMS and merchants only.
const MARCH_3 = new Date(2026, 2, 3, 8, 41)
const REF = '412345678901'

describe('saveSmsTransaction', () => {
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

  async function addSms(): Promise<number> {
    const [row] = await db
      .insert(smsMessages)
      .values({ sender: 'enc', body: 'enc', dateTime: MARCH_3 })
      .returning({ id: smsMessages.id })
    return row.id
  }

  async function smsInput(overrides: Partial<SmsSaveInput> = {}): Promise<SmsSaveInput> {
    return {
      smsId: overrides.smsId ?? (await addSms()),
      occurredAt: MARCH_3,
      sender: 'VM-HDFCBK-S',
      body: `Rs.200.00 debited from A/c XX4321 to VPA payee@okexmp (UPI Ref No ${REF}).`,
      amount: 200,
      type: TRANSACTION_TYPE.Debit,
      merchantName: 'Sunrise Dairy',
      categoryName: 'Groceries',
      ...overrides,
    }
  }

  async function addMerchant(name: string): Promise<number> {
    const [row] = await db.insert(merchants).values({ name }).returning({ id: merchants.id })
    return row.id
  }

  async function addStatementRow(values: Partial<NewTransaction> = {}): Promise<number> {
    const [row] = await db
      .insert(transactions)
      .values({
        amount: 200,
        type: TRANSACTION_TYPE.Debit,
        occurredAt: new Date(2026, 2, 3),
        source: 'statement',
        sourceId: 1,
        description: 'UPI/DR/412345678901/SUNRISE DA/HDFC/payee@okexmp',
        ...values,
      })
      .returning({ id: transactions.id })
    return row.id
  }

  const neverAsk = { confirmSameTransaction: jest.fn(async () => true) }

  beforeEach(() => neverAsk.confirmSameTransaction.mockClear())

  it('inserts a new SMS transaction with the multi-source columns', async () => {
    const input = await smsInput()

    const result = await saveSmsTransaction(db, input, neverAsk)

    expect(result.kind).toBe('inserted')
    const [stored] = await db.select().from(transactions)
    expect(stored).toMatchObject({
      id: result.transactionId,
      smsId: input.smsId,
      source: 'sms',
      sourceId: input.smsId,
      occurredAt: MARCH_3,
      bank: 'HDFC',
      account: '4321',
      refNumber: REF,
      amount: 200,
      merchantId: result.merchantId,
      categoryId: result.categoryId,
    })
    expect(await db.select({ name: categories.name }).from(categories)).toEqual([{ name: 'Groceries' }])
    expect(neverAsk.confirmSameTransaction).not.toHaveBeenCalled()
  })

  it('updates the statement row with the same reference instead of inserting a second one', async () => {
    const existingId = await addStatementRow({ refNumber: REF, merchantId: await addMerchant('SUNRISE DA') })
    const input = await smsInput()

    const result = await saveSmsTransaction(db, input, neverAsk)

    expect(result).toMatchObject({ kind: 'linked', transactionId: existingId })
    const rows = await db.select().from(transactions)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      source: 'statement',
      sourceId: 1,
      smsId: input.smsId,
      account: '4321',
      bank: 'HDFC',
      refNumber: REF,
      merchantId: result.merchantId,
      categoryId: result.categoryId,
      occurredAt: new Date(2026, 2, 3),
    })
    expect(neverAsk.confirmSameTransaction).not.toHaveBeenCalled()
  })

  it('links a weak match without asking when both rows have the same merchant', async () => {
    const existingId = await addStatementRow({ merchantId: await addMerchant('Sunrise Dairy'), description: 'POS' })
    const input = await smsInput({ body: 'Rs.200 spent on Card XX9876 at SUNRISE DAIRY.' })

    const plan = await planSmsSave(db, input)
    const result = await saveSmsTransaction(db, input, neverAsk)

    expect(plan).toMatchObject({ match: { existingId, confidence: 'weak' }, needsReview: false })
    expect(result).toMatchObject({ kind: 'linked', transactionId: existingId })
    expect(neverAsk.confirmSameTransaction).not.toHaveBeenCalled()
  })

  describe('a weak match with another merchant', () => {
    let existingId: number
    let input: SmsSaveInput

    beforeEach(async () => {
      existingId = await addStatementRow({ merchantId: await addMerchant('ASHA STO'), description: 'POS' })
      input = await smsInput({ body: 'Rs.200 spent on Card XX9876 at SUNRISE DAIRY.' })
    })

    it('asks, naming the statement row, and links when the user says same', async () => {
      const ask = { confirmSameTransaction: jest.fn(async () => true) }

      const result = await saveSmsTransaction(db, input, ask)

      expect(ask.confirmSameTransaction).toHaveBeenCalledWith({
        existingId,
        confidence: 'weak',
        amount: 200,
        occurredAt: new Date(2026, 2, 3),
        source: 'statement',
        merchantName: 'ASHA STO',
      })
      expect(result).toMatchObject({ kind: 'linked', transactionId: existingId })
      expect(await db.select().from(transactions)).toHaveLength(1)
    })

    it('inserts a second row when the user says different', async () => {
      const result = await saveSmsTransaction(db, input, { confirmSameTransaction: async () => false })

      expect(result.kind).toBe('inserted')
      expect(await db.select({ id: transactions.id }).from(transactions).orderBy(asc(transactions.id))).toEqual([
        { id: existingId },
        { id: result.transactionId },
      ])
    })
  })

  it('asks before linking to a row another SMS brought, unless the reference matches', async () => {
    const card = (smsId: number) =>
      smsInput({ smsId, body: 'Rs.200 spent on Card XX9876 at SUNRISE DAIRY.', sender: 'AD-ICICIT' })
    const first = await saveSmsTransaction(db, await card(await addSms()), neverAsk)

    const second = await planSmsSave(db, await card(await addSms()))

    expect(second).toMatchObject({
      match: { existingId: first.transactionId, confidence: 'strong' },
      needsReview: true,
    })

    const withRef = await saveSmsTransaction(db, await smsInput({ amount: 75 }), neverAsk)
    const sameRef = await planSmsSave(db, await smsInput({ amount: 75 }))
    expect(sameRef).toMatchObject({
      match: { existingId: withRef.transactionId, confidence: 'ref' },
      needsReview: false,
    })
  })

  it('links a second save of the same SMS to its own row without asking', async () => {
    const input = await smsInput({ body: 'Rs.200 spent on Card XX9876 at SUNRISE DAIRY.' })
    const first = await saveSmsTransaction(db, input, neverAsk)

    const again = await saveSmsTransaction(db, { ...input, categoryName: 'Dairy' }, neverAsk)

    expect(again).toMatchObject({ kind: 'linked', transactionId: first.transactionId })
    expect(await db.select().from(transactions)).toHaveLength(1)
    expect(neverAsk.confirmSameTransaction).not.toHaveBeenCalled()
  })

  it('keeps a soft-deleted match deleted', async () => {
    const existingId = await addStatementRow({ refNumber: REF, deletedAt: new Date(2026, 2, 4) })

    const result = await saveSmsTransaction(db, await smsInput(), neverAsk)

    expect(result).toMatchObject({ kind: 'linked', transactionId: existingId })
    const [stored] = await db.select().from(transactions).where(eq(transactions.id, existingId))
    expect(stored.deletedAt).toEqual(new Date(2026, 2, 4))
  })

  it('writes nothing from a plan the ledger has moved past', async () => {
    const input = await smsInput()
    const plan = await planSmsSave(db, input)
    await addStatementRow({ refNumber: REF })

    expect(await commitSmsSave(db, plan)).toEqual({ status: 'stale' })
    expect(await db.select().from(transactions)).toHaveLength(1)
  })

  it('refuses to separate a match that was not marked for review', async () => {
    await addStatementRow({ refNumber: REF })
    const plan = await planSmsSave(db, await smsInput())

    await expect(commitSmsSave(db, plan, { separate: true })).rejects.toThrow('marked for review')
  })

  describe('undoSmsSave', () => {
    it('deletes the row the save inserted, so the same SMS can be saved again', async () => {
      const input = await smsInput()
      const saved = await saveSmsTransaction(db, input, neverAsk)

      await undoSmsSave(db, saved.undo)

      expect(await db.select().from(transactions)).toEqual([])
      expect(await db.select().from(merchantCategoryGroups)).toEqual([])
      expect((await saveSmsTransaction(db, input, neverAsk)).kind).toBe('inserted')
    })

    it('gives a row that was there before the save its values back', async () => {
      const dairy = await addMerchant('SUNRISE DA')
      await addStatementRow({ refNumber: REF, merchantId: dairy, description: 'milk' })
      const before = await db.select().from(transactions)

      const saved = await saveSmsTransaction(db, await smsInput(), neverAsk)
      expect(await db.select().from(transactions)).not.toEqual(before)
      await undoSmsSave(db, saved.undo)

      expect(await db.select().from(transactions)).toEqual(before)
    })

    it('keeps a category link that was there before the save', async () => {
      await saveSmsTransaction(db, await smsInput(), neverAsk)
      const second = await saveSmsTransaction(
        db,
        await smsInput({ body: 'Rs.200 spent on Card XX9876 at SUNRISE DAIRY.', occurredAt: new Date(2026, 5, 9) }),
        neverAsk
      )

      await undoSmsSave(db, second.undo)

      expect(await db.select().from(merchantCategoryGroups)).toHaveLength(1)
      expect(await db.select().from(transactions)).toHaveLength(1)
    })
  })
})
