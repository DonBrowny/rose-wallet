import {
  categories,
  merchantAliases,
  merchantAliasRejections,
  merchantCategoryGroups,
  merchants,
  smsMessages,
  TRANSACTION_TYPE,
  transactions,
  type NewTransaction,
} from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { saveSmsAnswered } from '@/test-utils/save-answered'
import { importStatement } from '@/services/statement-import/import-statement'
import { mergeMerchantInto } from '@/services/statement-import/import-merchant-review'
import { addMerchantAlias, mergeMerchants, rejectMerchantAlias } from '@/services/database/merchant-aliases-repository'
import { setMerchantCategorySetting } from '@/services/database/merchants-repository'
import type { ParsedStatementRow } from '@/utils/statement/types'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { asc, eq } from 'drizzle-orm'
import { loadKnownMerchants } from './known-merchants'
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
      isCategoryPicked: false,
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

    const result = await saveSmsAnswered(db, input, neverAsk)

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

    const result = await saveSmsAnswered(db, input, neverAsk)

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
    const result = await saveSmsAnswered(db, input, neverAsk)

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

      const result = await saveSmsAnswered(db, input, ask)

      expect(ask.confirmSameTransaction).toHaveBeenCalledWith({
        existingId,
        confidence: 'weak',
        amount: 200,
        occurredAt: new Date(2026, 2, 3),
        source: 'statement',
        merchantName: 'ASHA STO',
        categoryName: null,
        isDeleted: false,
      })
      expect(result).toMatchObject({ kind: 'linked', transactionId: existingId })
      expect(await db.select().from(transactions)).toHaveLength(1)
    })

    it('inserts a second row when the user says different', async () => {
      const result = await saveSmsAnswered(db, input, { confirmSameTransaction: async () => false })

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
    const first = await saveSmsAnswered(db, await card(await addSms()), neverAsk)

    const second = await planSmsSave(db, await card(await addSms()))

    expect(second).toMatchObject({
      match: { existingId: first.transactionId, confidence: 'strong' },
      needsReview: true,
    })

    const withRef = await saveSmsAnswered(db, await smsInput({ amount: 75 }), neverAsk)
    const sameRef = await planSmsSave(db, await smsInput({ amount: 75 }))
    expect(sameRef).toMatchObject({
      match: { existingId: withRef.transactionId, confidence: 'ref' },
      needsReview: false,
    })
  })

  it('links a second save of the same SMS to its own row without asking', async () => {
    const input = await smsInput({ body: 'Rs.200 spent on Card XX9876 at SUNRISE DAIRY.' })
    const first = await saveSmsAnswered(db, input, neverAsk)

    const again = await saveSmsAnswered(db, { ...input, categoryName: 'Dairy' }, neverAsk)

    expect(again).toMatchObject({ kind: 'linked', transactionId: first.transactionId })
    expect(await db.select().from(transactions)).toHaveLength(1)
    expect(neverAsk.confirmSameTransaction).not.toHaveBeenCalled()
  })

  describe('a match the user deleted', () => {
    const DELETED = { refNumber: REF, deletedAt: new Date(2026, 2, 4) }
    const picked = { merchantName: 'NEW SHOP', categoryName: 'New category', isCategoryPicked: true }

    it('is asked about, also when it is certain, and also when this SMS brought it', async () => {
      const existingId = await addStatementRow(DELETED)
      const input = await smsInput()
      expect(await saveSmsTransaction(db, input)).toMatchObject({
        status: 'ask',
        match: { existingId, confidence: 'ref', isDeleted: true },
      })

      await db.update(transactions).set({ source: 'sms', sourceId: input.smsId, smsId: input.smsId })
      expect(await saveSmsTransaction(db, input)).toMatchObject({ status: 'ask', match: { isDeleted: true } })
    })

    it('stays deleted, with its merchant and category: nothing is made for an expense nobody sees', async () => {
      const existingId = await addStatementRow({ ...DELETED, merchantId: await addMerchant('Old shop') })
      const before = await ledger()

      const saved = await saveSmsAnswered(db, await smsInput(picked), { confirmSameTransaction: async () => true })
      expect(saved).toMatchObject({ kind: 'linked', isDeleted: true, transactionId: existingId })
      const after = await ledger()
      expect({ ...after, transactions: [] }).toEqual({ ...before, transactions: [] })
      expect(after.transactions).toMatchObject([{ merchantId: 1, categoryId: null, deletedAt: DELETED.deletedAt }])

      await undoSmsSave(db, saved.undo)
      expect(await ledger()).toEqual(before)
    })

    it('stays deleted beside the new expense, when the user adds it as new', async () => {
      await addStatementRow(DELETED)
      const before = await ledger()
      const saved = await saveSmsAnswered(db, await smsInput(picked), { confirmSameTransaction: async () => false })
      expect(saved).toMatchObject({ kind: 'inserted', isDeleted: false })
      expect(await db.select().from(transactions)).toMatchObject([
        { deletedAt: DELETED.deletedAt },
        { deletedAt: null, amount: 200, source: 'sms' },
      ])
      await undoSmsSave(db, saved.undo)
      expect(await ledger()).toEqual(before)
    })
  })

  describe('a match the user deleted, beside one that is not', () => {
    const DELETED = { deletedAt: new Date(2026, 2, 4) }
    const TYPED = { source: 'manual' as const, sourceId: null }
    // By its reference, or only by its amount two days away.
    const CERTAIN = { refNumber: REF }
    const POSSIBLE = { occurredAt: new Date(2026, 2, 1) }

    it.each([
      ['deleted first', [DELETED, {}]],
      ['deleted last', [{}, DELETED]],
      ['deleted first, and certain', [{ ...DELETED, ...CERTAIN }, {}]],
      ['deleted first, and only possible', [{ ...DELETED, ...POSSIBLE }, CERTAIN]],
      ['certain, while the other is only possible', [{ ...DELETED, ...CERTAIN }, POSSIBLE]],
    ])('is not asked about: the payment is counted once (%s)', async (_, rows) => {
      const ids: number[] = []
      for (const row of rows) ids.push(await addStatementRow({ ...TYPED, ...row }))
      const live = ids[rows.findIndex((row) => !('deletedAt' in row))]
      const input = await smsInput()

      const asked = await saveSmsTransaction(db, input)
      if (asked.status === 'ask') expect(asked.match).toMatchObject({ existingId: live, isDeleted: false })
      const saved = await saveSmsAnswered(db, input, { confirmSameTransaction: async () => true })
      expect(saved).toMatchObject({ kind: 'linked', transactionId: live, isDeleted: false })
      const counted = (await db.select().from(transactions)).filter(({ deletedAt }) => deletedAt === null)
      expect(counted).toHaveLength(1)
    })
  })

  it('writes nothing while it asks, nor for an answer about another match', async () => {
    const existingId = await addStatementRow({ merchantId: await addMerchant('Milk') })
    const input = await smsInput({ merchantName: 'NEW SHOP', categoryName: 'New category', isCategoryPicked: true })
    const before = await ledger()
    const asked = await saveSmsTransaction(db, input)
    expect(asked).toMatchObject({ status: 'ask', match: { existingId, isDeleted: false } })
    expect(await ledger()).toEqual(before)

    // Deleted while the question was open: it is another question now.
    if (asked.status !== 'ask') throw new Error('not asked')
    await db.update(transactions).set({ deletedAt: new Date(2026, 2, 5) })
    const deleted = await ledger()
    const again = await saveSmsTransaction(db, input, { match: asked.match, isSame: true })
    expect(again).toMatchObject({ status: 'ask', match: { existingId, isDeleted: true } })
    expect(await ledger()).toEqual(deleted)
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

  async function addCategory(name: string): Promise<number> {
    const [row] = await db.insert(categories).values({ name }).returning({ id: categories.id })
    return row.id
  }

  /** Everything a save can change, to compare before and after. */
  async function ledger() {
    return {
      transactions: await db.select().from(transactions),
      merchants: await db.select().from(merchants),
      aliases: await db.select().from(merchantAliases),
      rejections: await db.select().from(merchantAliasRejections),
      categories: await db.select().from(categories),
      links: await db.select().from(merchantCategoryGroups),
    }
  }

  const aliases = async () =>
    (await db.select().from(merchantAliases)).map(({ aliasKey, merchantId }) => [aliasKey, merchantId])

  const CARD = 'Rs.200 spent on Card XX9876 at a shop.'
  const spend = (overrides: Partial<SmsSaveInput> = {}) => smsInput({ body: CARD, ...overrides })

  function statementRow(amount: number, day: string, shop: string): ParsedStatementRow {
    const narration = `UPI/DR/000000000001/${shop}/HDFC/payee@okexmp`
    return { rowIndex: 1, date: `2026-04-${day}`, amount, type: 'debit', narration, ref: '' }
  }
  const importRows = (...rows: ParsedStatementRow[]) =>
    importStatement(
      db,
      { template: { id: 't', name: 'Test bank', bank: 'HDFC' }, fileName: 'april.csv', rows },
      { encryptNarration: (plain) => plain }
    )

  describe('the merchant', () => {
    it('is one merchant for a name in other capitals, and has the name in the message as one of its names', async () => {
      const first = await saveSmsAnswered(db, await spend({ merchantName: 'McDonald’s' }), neverAsk)
      const second = await saveSmsAnswered(
        db,
        await spend({ merchantName: 'MCDONALDS', occurredAt: new Date(2026, 5, 9) }),
        neverAsk
      )

      expect(second.merchantId).toBe(first.merchantId)
      expect(await db.select().from(merchants)).toMatchObject([{ id: first.merchantId, name: 'McDonald’s' }])
      expect(await aliases()).toEqual([['mcdonalds', first.merchantId]])
    })

    it('from a statement is found by its spelling in an SMS once the user said they are the same', async () => {
      await importRows(statementRow(90, '02', 'SUNRISE DAIRY'))
      const [{ id: dairy }] = await db.select().from(merchants)

      const said = await spend({ merchantName: 'SUNRISE DA PVT', sameAsMerchantId: dairy })
      const first = await saveSmsAnswered(db, said, neverAsk)
      const next = await spend({ merchantName: 'Sunrise Da Pvt', occurredAt: new Date(2026, 5, 9) })
      const second = await saveSmsAnswered(db, next, neverAsk)

      expect([first.merchantId, second.merchantId]).toEqual([dairy, dairy])
      expect(await db.select().from(merchants)).toHaveLength(1)
    })

    it('from an SMS is found in a statement, by its own name and by one combined with it', async () => {
      const sms = await saveSmsAnswered(db, await spend({ isCategoryPicked: true }), neverAsk)
      const { mergeSuggestions } = await importRows(
        statementRow(90, '02', 'SUNRISE DAIRY'),
        statementRow(80, '05', 'SUNRISE DAIRY PV')
      )
      expect(mergeSuggestions).toEqual([
        expect.objectContaining({
          aliasKey: 'sunrise dairy pv',
          suggestions: [expect.objectContaining({ merchantId: sms.merchantId, name: 'Sunrise Dairy' })],
        }),
      ])
      await mergeMerchantInto(db, mergeSuggestions[0].merchantId, {
        merchantId: sms.merchantId!,
        name: 'Sunrise Dairy',
      })
      const again = await saveSmsAnswered(
        db,
        await spend({ merchantName: 'Sunrise Dairy PV', occurredAt: new Date(2026, 5, 9) }),
        neverAsk
      )

      expect(again.merchantId).toBe(sms.merchantId)
      const rows = await db.select().from(transactions)
      expect(new Set(rows.map(({ merchantId }) => merchantId))).toEqual(new Set([sms.merchantId]))
      expect(new Set(rows.map(({ categoryId }) => categoryId))).toEqual(new Set([sms.categoryId]))
    })

    it('is not suggested to a statement import after the user said the name is another one', async () => {
      const dairy = await addMerchant('Sunrise Dairy')
      await rejectMerchantAlias(db, 'sunrise dairy pv', dairy)

      expect((await importRows(statementRow(80, '05', 'SUNRISE DAIRY PV'))).mergeSuggestions).toEqual([])
    })

    it('is not combined by an answer once the name has a merchant of its own', async () => {
      const own = await saveSmsAnswered(db, await spend({ merchantName: 'Sunrise Dairy PV' }), neverAsk)
      const dairy = await addMerchant('Sunrise Dairy')

      const late = await spend({
        merchantName: 'SUNRISE DAIRY PV',
        sameAsMerchantId: dairy,
        occurredAt: new Date(2026, 5, 9),
      })
      expect((await saveSmsAnswered(db, late, neverAsk)).merchantId).toBe(own.merchantId)
    })

    it('has a name in other letters found as it is written', async () => {
      const first = await saveSmsAnswered(db, await spend({ merchantName: 'चाय वाला' }), neverAsk)
      const second = await saveSmsAnswered(
        db,
        await spend({ merchantName: 'चाय वाला', occurredAt: new Date(2026, 5, 9) }),
        neverAsk
      )
      const other = await saveSmsAnswered(
        db,
        await spend({ merchantName: 'दूध वाला', occurredAt: new Date(2026, 6, 9) }),
        neverAsk
      )

      expect(second.merchantId).toBe(first.merchantId)
      expect(other.merchantId).not.toBe(first.merchantId)
    })

    it.each([
      ['phone numbers', '9876543210@ybl', '9876543211@ybl'],
      ['QR codes', 'paytmqr281005050101@paytm', 'paytmqr281005050102@paytm'],
      ['accounts', 'A/c XX1234', 'A/c XX5678'],
      ['names in two scripts', 'चाय SHOP', 'दूध SHOP'],
    ])('stays apart from another payee, for %s that differ only in part', async (_, one, other) => {
      const first = await saveSmsAnswered(db, await spend({ merchantName: one, isCategoryPicked: true }), neverAsk)
      const known = await loadKnownMerchants(db)
      expect(known.find(merchantLookupKey(other)!)).toBeNull()
      expect(known.suggest(merchantLookupKey(other)!)).toEqual([])

      const input = await spend({ merchantName: other, occurredAt: new Date(2026, 5, 9) })
      const second = await saveSmsAnswered(db, input, neverAsk)
      expect(second.merchantId).not.toBe(first.merchantId)
      expect((await db.select().from(merchants)).map(({ name }) => name)).toEqual([one, other])
    })

    it('is one merchant for a UPI handle in an SMS and in a statement', async () => {
      const sms = await saveSmsAnswered(db, await spend({ merchantName: '9876543210@ybl' }), neverAsk)
      const { rows } = await importRows({
        ...statementRow(90, '02', ''),
        narration: 'UPI/DR/000000000001/9876543210/HDFC/9876543210@ybl',
      })

      expect(rows).toMatchObject([{ kind: 'insert', merchantId: sms.merchantId }])
      expect(await aliases()).toEqual([['9876543210@ybl', sms.merchantId]])
    })

    it('is not found through an alias stored without its digits, but is by its own name', async () => {
      const first = await addMerchant('9876543210@ybl')
      await addMerchantAlias(db, 'ybl', first)

      const other = await saveSmsAnswered(db, await spend({ merchantName: '9123456789@ybl' }), neverAsk)
      const same = await saveSmsAnswered(
        db,
        await spend({ merchantName: '9876543210@ybl', occurredAt: new Date(2026, 5, 9) }),
        neverAsk
      )
      expect(other.merchantId).not.toBe(first)
      expect(same.merchantId).toBe(first)
    })

    it('learns the category only when the user picked it', async () => {
      await saveSmsAnswered(db, await spend({ categoryName: 'Other' }), neverAsk)
      expect(await db.select().from(merchantCategoryGroups)).toEqual([])

      const picked = await spend({ isCategoryPicked: true, occurredAt: new Date(2026, 5, 9) })
      const { merchantId, categoryId } = await saveSmsAnswered(db, picked, neverAsk)
      expect(await db.select().from(merchantCategoryGroups)).toEqual([
        expect.objectContaining({ merchantId, categoryId }),
      ])
    })
  })

  describe('a spend without a merchant', () => {
    it.each(['', '  ', 'Unknown', 'UNKNOWN'])('named "%s" has none, no alias, and teaches nothing', async (name) => {
      const input = await spend({ merchantName: name, isCategoryPicked: true })
      const saved = await saveSmsAnswered(db, input, neverAsk)

      expect(saved.merchantId).toBeNull()
      expect(await ledger()).toMatchObject({ merchants: [], aliases: [], links: [] })
    })

    it('is not joined to the shared "Unknown" of an older version, or taken for its expense without asking', async () => {
      const unknown = await addMerchant('Unknown')
      await addMerchantAlias(db, 'unknown', unknown)
      await addStatementRow({ merchantId: unknown, description: 'POS' })
      const input = await spend({ merchantName: 'Unknown', body: 'Rs.200 paid.' })

      expect(await planSmsSave(db, input)).toMatchObject({ needsReview: true, match: { merchantName: null } })
      const saved = await saveSmsAnswered(db, input, { confirmSameTransaction: async () => false })
      expect(saved.merchantId).toBeNull()
    })

    it('gives a matched expense no merchant, and takes none away', async () => {
      const typed = await addMerchant('Lunch with Asha')
      await addStatementRow({ merchantId: typed })

      const saved = await saveSmsAnswered(db, await spend({ merchantName: '' }), neverAsk)
      expect(saved).toMatchObject({ kind: 'linked', merchantId: typed })
    })
  })

  describe('a match', () => {
    let typedId: number
    let food: number
    let lunch: number

    beforeEach(async () => {
      food = await addCategory('Food')
      await addCategory('Other')
      lunch = await addMerchant('Lunch with Asha')
      typedId = await addStatementRow({ source: 'manual', sourceId: null, merchantId: lunch, categoryId: food })
    })

    const stored = async () => (await db.select().from(transactions).where(eq(transactions.id, typedId)))[0]
    const sms = (overrides: Partial<SmsSaveInput> = {}) =>
      smsInput({ merchantName: 'SWIGGY', categoryName: 'Other', ...overrides })

    it('the user confirmed keeps its merchant and category, and has its blanks filled', async () => {
      const input = await sms()
      const plan = await planSmsSave(db, input)
      expect(plan.needsReview).toBe(true)

      const result = await saveSmsAnswered(db, input, { confirmSameTransaction: async () => true })

      expect(result).toMatchObject({ kind: 'linked', transactionId: typedId, merchantId: lunch, categoryId: food })
      expect(await stored()).toMatchObject({
        merchantId: lunch,
        categoryId: food,
        smsId: input.smsId,
        bank: 'HDFC',
        account: '4321',
        refNumber: REF,
      })
      // Nothing uses a merchant named SWIGGY, so there is none.
      expect(await db.select().from(merchants)).toMatchObject([{ id: lunch, name: 'Lunch with Asha' }])
      expect(await aliases()).toEqual([])
    })

    it('that is certain, and linked without a question, keeps them too', async () => {
      await db.update(transactions).set({ refNumber: REF }).where(eq(transactions.id, typedId))

      const result = await saveSmsAnswered(db, await sms(), neverAsk)

      expect(neverAsk.confirmSameTransaction).not.toHaveBeenCalled()
      expect(result).toMatchObject({ kind: 'linked', transactionId: typedId })
      expect(await stored()).toMatchObject({ merchantId: lunch, categoryId: food })
    })

    it('takes a category picked on the card, and keeps its merchant', async () => {
      const input = await sms({ categoryName: 'Groceries', isCategoryPicked: true })
      const { categoryId } = await saveSmsAnswered(db, input, neverAsk)

      expect(categoryId).not.toBe(food)
      expect(await stored()).toMatchObject({ merchantId: lunch, categoryId })
    })

    it('without a merchant or a category gets the card’s', async () => {
      await db.update(transactions).set({ merchantId: null, categoryId: null }).where(eq(transactions.id, typedId))
      const { merchantId, categoryId } = await saveSmsAnswered(db, await sms(), neverAsk)

      expect(await stored()).toMatchObject({ merchantId, categoryId })
      expect(await db.select().from(merchants).where(eq(merchants.id, merchantId!))).toMatchObject([{ name: 'SWIGGY' }])
    })

    it('learns the other name of the merchant the user said it is, and still keeps its own', async () => {
      const swiggy = await addMerchant('Swiggy')
      const input = await sms({ merchantName: 'SWIGGY INSTAMART', sameAsMerchantId: swiggy })
      await saveSmsAnswered(db, input, neverAsk)

      expect(await stored()).toMatchObject({ merchantId: lunch })
      expect(await aliases()).toEqual([['swiggy instamart', swiggy]])
    })
  })

  describe('undoSmsSave', () => {
    it('deletes the row the save inserted, so the same SMS can be saved again', async () => {
      const input = await smsInput()
      const saved = await saveSmsAnswered(db, input, neverAsk)

      await undoSmsSave(db, saved.undo)

      expect(await db.select().from(transactions)).toEqual([])
      expect(await db.select().from(merchantCategoryGroups)).toEqual([])
      expect((await saveSmsAnswered(db, input, neverAsk)).kind).toBe('inserted')
    })

    it('gives a row that was there before the save its values back', async () => {
      const dairy = await addMerchant('SUNRISE DA')
      await addStatementRow({ refNumber: REF, merchantId: dairy, description: 'milk' })
      const before = await db.select().from(transactions)

      const saved = await saveSmsAnswered(db, await smsInput(), neverAsk)
      expect(await db.select().from(transactions)).not.toEqual(before)
      await undoSmsSave(db, saved.undo)

      expect(await db.select().from(transactions)).toEqual(before)
    })

    it('leaves the row with the merchant its own was combined into meanwhile', async () => {
      const dairy = await addMerchant('SUNRISE DA')
      const farms = await addMerchant('Sunrise Farms')
      await addStatementRow({ refNumber: REF, merchantId: dairy })
      const saved = await saveSmsAnswered(db, await smsInput(), neverAsk)
      await mergeMerchants(db, farms, dairy)

      await undoSmsSave(db, saved.undo)

      expect(await db.select().from(transactions)).toMatchObject([{ merchantId: farms, smsId: null }])
    })

    it('keeps a merchant the user has set by now', async () => {
      const saved = await saveSmsAnswered(db, await smsInput(), neverAsk)
      await setMerchantCategorySetting(db, saved.merchantId!, 'always-ask')

      await undoSmsSave(db, saved.undo)

      expect(await db.select().from(merchants)).toMatchObject([{ id: saved.merchantId, alwaysAsk: true }])
    })

    it('keeps a category link that was there before the save', async () => {
      await saveSmsAnswered(db, await smsInput({ isCategoryPicked: true }), neverAsk)
      const second = await saveSmsAnswered(
        db,
        await smsInput({
          body: 'Rs.200 spent on Card XX9876 at SUNRISE DAIRY.',
          occurredAt: new Date(2026, 5, 9),
          isCategoryPicked: true,
        }),
        neverAsk
      )

      await undoSmsSave(db, second.undo)

      expect(await db.select().from(merchantCategoryGroups)).toHaveLength(1)
      expect(await db.select().from(transactions)).toHaveLength(1)
    })

    describe('puts everything back', () => {
      it.each<[string, Partial<SmsSaveInput>]>([
        ['a merchant and a category the save made', { categoryName: 'Dairy', isCategoryPicked: true }],
        ['a new name of a merchant found by its name', { merchantName: 'ASHA STORES' }],
        ['a new name the user confirmed', { merchantName: 'ASHA STO', sameAsMerchantId: 1, isCategoryPicked: true }],
      ])('after %s', async (_, overrides) => {
        await addMerchant('Asha Stores')
        await addCategory('Groceries')
        const before = await ledger()

        const saved = await saveSmsAnswered(db, await spend(overrides), neverAsk)
        expect((await ledger()).aliases).toHaveLength(1)
        await undoSmsSave(db, saved.undo)

        expect(await ledger()).toEqual(before)
      })

      it('after a match took the card’s merchant and category, or a name was combined on it', async () => {
        const stores = await addMerchant('Asha Stores')
        await addStatementRow({ refNumber: REF })
        const before = await ledger()

        const input = await smsInput({ merchantName: 'ASHA STO', sameAsMerchantId: stores, isCategoryPicked: true })
        const saved = await saveSmsAnswered(db, input, neverAsk)
        expect((await ledger()).transactions[0]).toMatchObject({ merchantId: stores })
        await undoSmsSave(db, saved.undo)

        expect(await ledger()).toEqual(before)
      })
    })

    it('keeps what the save made once something else uses it, and forgets a No about a merchant that goes', async () => {
      const saved = await saveSmsAnswered(db, await spend(), neverAsk)
      await rejectMerchantAlias(db, 'sunrise dal', saved.merchantId!)
      await addStatementRow({ amount: 5, merchantId: saved.merchantId, categoryId: saved.categoryId })
      await undoSmsSave(db, saved.undo)
      expect(await ledger()).toMatchObject({
        merchants: [{ name: 'Sunrise Dairy' }],
        categories: [{ name: 'Groceries' }],
      })

      await db.delete(transactions)
      await db.delete(merchantAliasRejections)
      await db.delete(merchants)
      const alone = await saveSmsAnswered(db, await spend(), neverAsk)
      await rejectMerchantAlias(db, 'sunrise dal', alone.merchantId!)
      await undoSmsSave(db, alone.undo)
      expect(await ledger()).toMatchObject({ merchants: [], rejections: [] })
    })
  })
})
