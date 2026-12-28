import {
  categories,
  merchants,
  smsMessages,
  statementImports,
  TRANSACTION_TYPE,
  transactions,
  type NewTransaction,
} from '@/db/schema'
import {
  openLocalSqliteDb,
  removeDbFile,
  tempDbPath,
  type LocalSqliteDb,
  applyMigrations,
} from '@/test-utils/local-sqlite-db'
import { withFlippedTag } from '@/test-utils/secure-text'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { encryptText, encryptTextWithSecret, generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { eq } from 'drizzle-orm'
import {
  countMerchantExpenses,
  deleteTransaction,
  fetchCategoryTotals,
  fetchExpenseById,
  fetchExpenseDetail,
  fetchExpensesByMonth,
  fetchMonthlyTotals,
  fetchRecentExpenses,
  getExpenseStats,
  insertTransaction,
  restoreTransaction,
} from './transactions-repository'

// Real AES-GCM: the library's own Jest mock is Node's crypto, which 1.x follows.
jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

// Synthetic rows only. Months are 0-based, as in getMonthRange.
const MARCH = 2
const MULTI_SOURCE_MIGRATION = 6
const SECRET = 'a3f1c2e4b5d60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90'
const SMS_SENDER = 'VM-TESTBK'
const SMS_BODY = 'Rs.100.00 debited from A/c XX1234 at Corner Dairy'
const NARRATION = 'UPI/612345678901/Corner Dairy'

function seconds(date: Date): number {
  return Math.floor(date.getTime() / 1000)
}

describe('transactions repository', () => {
  let dbFile: string
  let local: LocalSqliteDb

  beforeEach(() => {
    setEncryptionSecret(SECRET)
  })

  afterEach(() => {
    storage.remove(MMKV_KEYS.APP.SMS_SECRET)
    local.client.close()
    removeDbFile(dbFile)
  })

  describe('on a device that already had data before migration 0006', () => {
    // The pre-0006 queries, as the repository ran them: dates come from the linked SMS.
    const OLD_MONTH_ROWS = `SELECT t.id FROM transactions t LEFT JOIN sms_messages s ON t.sms_id = s.id
      WHERE t.type = 'debit' AND s.date_time BETWEEN ? AND ? ORDER BY s.date_time DESC`
    const OLD_MONTH_STATS = `SELECT sum(t.amount) AS total, count(t.id) AS count FROM transactions t
      LEFT JOIN sms_messages s ON t.sms_id = s.id WHERE t.type = 'debit' AND s.date_time BETWEEN ? AND ?`
    const OLD_RECENT_ROWS = `SELECT t.id FROM transactions t LEFT JOIN sms_messages s ON t.sms_id = s.id
      WHERE t.type = 'debit' ORDER BY s.date_time DESC LIMIT 5`

    beforeEach(async () => {
      dbFile = tempDbPath()
      local = await openLocalSqliteDb(dbFile, { to: MULTI_SOURCE_MIGRATION - 1 })
      const { client } = local
      await client.execute(`INSERT INTO categories (id, name) VALUES (1, 'Groceries')`)
      await client.execute(`INSERT INTO merchants (id, name) VALUES (1, 'Corner Dairy')`)

      // Saved a day or more after the SMS arrived, so created_at never gives the same answer.
      const rows: [number, number, 'debit' | 'credit', Date][] = [
        [1, 120, 'debit', new Date(2026, 1, 27, 9, 0)],
        [2, 45.5, 'debit', new Date(2026, 1, 28, 23, 59)],
        [3, 300, 'debit', new Date(2026, 2, 1, 0, 5)],
        [4, 80, 'credit', new Date(2026, 2, 2, 12, 0)],
        [5, 999.99, 'debit', new Date(2026, 2, 15, 18, 30)],
        [6, 15, 'debit', new Date(2026, 2, 31, 23, 50)],
        [7, 60, 'debit', new Date(2026, 3, 1, 0, 1)],
      ]
      for (const [id, amount, type, smsDate] of rows) {
        await client.execute({
          sql: `INSERT INTO sms_messages (id, sender, body, date_time) VALUES (?, 'VM-TESTBK', 'enc', ?)`,
          args: [id, seconds(smsDate)],
        })
        const created = seconds(new Date(smsDate.getTime() + 36 * 3600 * 1000))
        await client.execute({
          sql: `INSERT INTO transactions (id, sms_id, amount, currency, type, category_id, merchant_id, created_at, updated_at)
            VALUES (?, ?, ?, 'INR', ?, 1, 1, ?, ?)`,
          args: [id, id, amount, type, created, created],
        })
      }
    })

    it('shows the same rows, totals and dates for each month after migrating', async () => {
      const months = [1, MARCH, 3].map((month) => {
        const start = new Date(2026, month, 1)
        const end = new Date(2026, month + 1, 0, 23, 59, 59, 999)
        return { month, args: [seconds(start), seconds(end)] }
      })
      const before = []
      for (const { args } of months) {
        const ids = (await local.client.execute({ sql: OLD_MONTH_ROWS, args })).rows.map((r) => Number(r.id))
        const [stats] = (await local.client.execute({ sql: OLD_MONTH_STATS, args })).rows
        before.push({ ids, total: Number(stats.total) || 0, count: Number(stats.count) })
      }
      const recentBefore = (await local.client.execute(OLD_RECENT_ROWS)).rows.map((r) => Number(r.id))

      await applyMigrations(local.client, { from: MULTI_SOURCE_MIGRATION })

      for (const [index, { month }] of months.entries()) {
        const list = await fetchExpensesByMonth(local.db, 2026, month)
        const stats = await getExpenseStats(local.db, {
          filter: { startDate: new Date(2026, month, 1), endDate: new Date(2026, month + 1, 0, 23, 59, 59, 999) },
        })
        expect({ ids: list.map((e) => e.id), total: stats.total, count: stats.count }).toEqual(before[index])
      }
      expect((await fetchRecentExpenses(local.db)).map((e) => e.id)).toEqual(recentBefore)
      expect((await fetchExpenseById(local.db, 6))?.occurredAt).toEqual(new Date(2026, 2, 31, 23, 50))
      expect(before[1]).toEqual({ ids: [6, 5, 3], total: 1314.99, count: 3 })
    })
  })

  describe('on a migrated database', () => {
    let db: LocalSqliteDb['db']
    let smsId: number

    beforeEach(async () => {
      dbFile = tempDbPath()
      local = await openLocalSqliteDb(dbFile)
      db = local.db
      await db.insert(categories).values({ id: 1, name: 'Groceries' })
      await db.insert(merchants).values({ id: 1, name: 'Corner Dairy' })
      const [sms] = await db
        .insert(smsMessages)
        .values({ sender: encryptText(SMS_SENDER), body: encryptText(SMS_BODY), dateTime: new Date(2026, 2, 3, 8, 0) })
        .returning({ id: smsMessages.id })
      smsId = sms.id
    })

    async function addRow(values: Partial<NewTransaction>): Promise<number> {
      const [row] = await db
        .insert(transactions)
        .values({ amount: 100, type: TRANSACTION_TYPE.Debit, categoryId: 1, merchantId: 1, ...values })
        .returning({ id: transactions.id })
      return row.id
    }

    it('lists and totals a statement row with SMS rows, by occurred_at', async () => {
      const fromSms = await addRow({ amount: 120, smsId, sourceId: smsId, occurredAt: new Date(2026, 2, 3, 8, 0) })
      const fromStatement = await addRow({
        amount: 250,
        source: 'statement',
        sourceId: 1,
        occurredAt: new Date(2026, 2, 10),
        description: 'enc-narration',
      })
      await addRow({ amount: 999, source: 'statement', occurredAt: new Date(2026, 3, 1) })

      expect((await fetchExpensesByMonth(db, 2026, MARCH)).map((e) => [e.id, e.source])).toEqual([
        [fromStatement, 'statement'],
        [fromSms, 'sms'],
      ])
      expect(
        await getExpenseStats(db, { filter: { startDate: new Date(2026, MARCH, 1), endDate: new Date(2026, 3, 0) } })
      ).toEqual({ total: 370, count: 2 })
      expect((await fetchRecentExpenses(db, 2)).map((e) => e.amount)).toEqual([999, 250])
      expect(await getExpenseStats(db, { filter: { startDate: new Date(2026, 2, 5) } })).toEqual({
        total: 1249,
        count: 2,
      })
    })

    it('leaves out deleted rows and transfers from lists and totals', async () => {
      const kept = await addRow({ amount: 40, occurredAt: new Date(2026, 2, 4) })
      const deleted = await addRow({ amount: 500, occurredAt: new Date(2026, 2, 5) })
      await addRow({ amount: 700, occurredAt: new Date(2026, 2, 6), isTransfer: true })

      await deleteTransaction(db, deleted)

      expect((await fetchExpensesByMonth(db, 2026, MARCH)).map((e) => e.id)).toEqual([kept])
      expect((await fetchRecentExpenses(db)).map((e) => e.id)).toEqual([kept])
      expect(await getExpenseStats(db)).toEqual({ total: 40, count: 1 })
      expect(await fetchExpenseById(db, deleted)).toBeNull()
      const [stored] = await db.select().from(transactions).where(eq(transactions.id, deleted))
      expect(stored.deletedAt).toBeInstanceOf(Date)
    })

    it('shows the SMS for an SMS row and the narration for a statement row', async () => {
      const fromSms = await addRow({ smsId, sourceId: smsId, occurredAt: new Date(2026, 2, 3, 8, 0) })
      const fromStatement = await addRow({
        source: 'statement',
        occurredAt: new Date(2026, 2, 10),
        description: encryptText(NARRATION),
        smsId,
      })

      expect(await fetchExpenseById(db, fromSms)).toMatchObject({
        source: 'sms',
        smsSender: SMS_SENDER,
        smsBody: SMS_BODY,
        narration: undefined,
        occurredAt: new Date(2026, 2, 3, 8, 0),
      })
      expect(await fetchExpenseById(db, fromStatement)).toMatchObject({
        source: 'statement',
        narration: NARRATION,
        occurredAt: new Date(2026, 2, 10),
      })
    })

    it('names a statement row by the template it was imported with, and only a statement row', async () => {
      const [imported] = await db
        .insert(statementImports)
        .values({ templateId: 'hdfc', templateName: 'HDFC savings', fileName: 'aug.xls' })
        .returning({ id: statementImports.id })
      const fromStatement = await addRow({
        source: 'statement',
        sourceId: imported.id,
        occurredAt: new Date(2026, 2, 9),
      })
      const fromSms = await addRow({ smsId, sourceId: imported.id, occurredAt: new Date(2026, 2, 9) })

      expect((await fetchExpenseById(db, fromStatement))?.statementName).toBe('HDFC savings')
      expect((await fetchExpenseById(db, fromSms))?.statementName).toBeUndefined()
    })

    it('gives the UPI reference of a payment from any source, and no NEFT number', async () => {
      const REF = '612345678901'
      const upiSms = encryptText(`Rs.100.00 debited. UPI Ref No ${REF}`)
      await db.update(smsMessages).set({ body: upiSms }).where(eq(smsMessages.id, smsId))
      const reference = async (values: Partial<NewTransaction>) =>
        (await fetchExpenseById(db, await addRow({ occurredAt: new Date(2026, 2, 3), ...values })))?.upiReference
      const line = (text: string) => ({ source: 'statement' as const, description: encryptText(text) })

      expect(await reference({ smsId, sourceId: smsId, refNumber: REF })).toBe(REF)
      expect(await reference({ ...line(NARRATION), refNumber: REF })).toBe(REF)
      expect(await reference({ source: 'manual', refNumber: REF })).toBe(REF)
      expect(await reference({ source: 'screenshot', refNumber: '12345678901' })).toBe('012345678901')
      expect(await reference({ ...line('NEFT DR-EXMP0000002-RENT'), refNumber: 'EXMPN24096000001' })).toBeNull()
      expect(await reference({ ...line(`IMPS-${REF}-RENT`), refNumber: REF })).toBeNull()
      expect(await reference({ source: 'screenshot' })).toBeNull()
    })

    it('brings a deleted expense back', async () => {
      const id = await addRow({ amount: 120, occurredAt: new Date(2026, 2, 3) })
      await deleteTransaction(db, id)
      expect(await fetchExpenseById(db, id)).toBeNull()

      await restoreTransaction(db, id)

      expect(await fetchExpenseById(db, id)).toMatchObject({ id, amount: 120 })
    })

    it("loads detail with the bank, the account and the total of the expense's month", async () => {
      const shown = await addRow({ amount: 120, bank: 'HDFC', account: '4412', occurredAt: new Date(2026, 2, 3) })
      await addRow({ amount: 380, occurredAt: new Date(2026, 2, 31, 23, 0) })
      await addRow({ amount: 900, occurredAt: new Date(2026, 3, 1) })
      await addRow({ amount: 50, occurredAt: new Date(2026, 2, 5), isTransfer: true })
      const deleted = await addRow({ amount: 70, occurredAt: new Date(2026, 2, 6) })
      await deleteTransaction(db, deleted)

      expect(await fetchExpenseDetail(db, shown)).toMatchObject({
        id: shown,
        bank: 'HDFC',
        account: '4412',
        monthTotal: 500,
      })
      expect(await fetchExpenseDetail(db, deleted)).toBeNull()
    })

    it('loads detail with no bank or account as null', async () => {
      const id = await addRow({ occurredAt: new Date(2026, 2, 3) })

      expect(await fetchExpenseDetail(db, id)).toMatchObject({ bank: null, account: null, monthTotal: 100 })
    })

    it('loads detail with the merchant and category ids, and null for an expense with neither', async () => {
      const id = await addRow({ occurredAt: new Date(2026, 2, 3) })
      const bare = await addRow({ occurredAt: new Date(2026, 2, 3), merchantId: null, categoryId: null })

      expect(await fetchExpenseDetail(db, id)).toMatchObject({ merchantId: 1, categoryId: 1 })
      expect(await fetchExpenseDetail(db, bare)).toMatchObject({ merchantId: null, categoryId: null })
    })

    it("counts the merchant's other expenses, leaving out deleted rows, transfers and credits", async () => {
      await db.insert(merchants).values({ id: 2, name: 'River Cafe' })
      const shown = await addRow({})
      await addRow({})
      await addRow({ categoryId: null })
      await addRow({ isTransfer: true })
      await addRow({ type: TRANSACTION_TYPE.Credit })
      await deleteTransaction(db, await addRow({}))
      await addRow({ merchantId: 2 })

      expect(await countMerchantExpenses(db, 1, shown)).toBe(2)
      expect(await countMerchantExpenses(db, 2, shown)).toBe(1)
    })

    it('loads an expense whose SMS cannot be decrypted, without the SMS text', async () => {
      await db
        .update(smsMessages)
        .set({
          sender: encryptTextWithSecret(SMS_SENDER, generateSecret()),
          body: withFlippedTag(encryptText(SMS_BODY)),
        })
        .where(eq(smsMessages.id, smsId))
      const fromSms = await addRow({ amount: 120, smsId, sourceId: smsId, occurredAt: new Date(2026, 2, 3, 8, 0) })

      const expense = await fetchExpenseById(db, fromSms)

      expect(expense).toMatchObject({ id: fromSms, amount: 120, merchantName: 'Corner Dairy', source: 'sms' })
      expect(expense?.smsSender).toBeUndefined()
      expect(expense?.smsBody).toBeUndefined()
    })

    it('loads a statement expense whose narration cannot be decrypted, without the narration', async () => {
      const fromStatement = await addRow({
        amount: 250,
        source: 'statement',
        occurredAt: new Date(2026, 2, 10),
        description: withFlippedTag(encryptText(NARRATION)),
      })

      const expense = await fetchExpenseById(db, fromStatement)

      expect(expense).toMatchObject({ id: fromStatement, amount: 250, categoryName: 'Groceries', source: 'statement' })
      expect(expense?.narration).toBeUndefined()
    })

    it("returns each expense's category icon and colour slot, and none for an expense with no category", async () => {
      await db.insert(categories).values({ id: 2, name: 'Pets', icon: null, colorSlot: 6 })
      await db.update(categories).set({ icon: 'shopping-cart', colorSlot: 1 }).where(eq(categories.id, 1))
      const groceries = await addRow({ occurredAt: new Date(2026, 2, 4) })
      const pets = await addRow({ categoryId: 2, occurredAt: new Date(2026, 2, 5) })
      const none = await addRow({ categoryId: null, occurredAt: new Date(2026, 2, 6) })

      const looks = (await fetchExpensesByMonth(db, 2026, MARCH)).map((e) => [
        e.id,
        e.categoryName,
        e.categoryIcon,
        e.categoryColorSlot,
      ])
      expect(looks).toEqual([
        [none, 'Uncategorized', null, null],
        [pets, 'Pets', null, 6],
        [groceries, 'Groceries', 'shopping-cart', 1],
      ])
      expect((await fetchRecentExpenses(db, 1))[0]).toMatchObject({ categoryIcon: null, categoryColorSlot: null })
      expect(await fetchExpenseById(db, pets)).toMatchObject({ categoryIcon: null, categoryColorSlot: 6 })
      expect(await fetchExpenseById(db, groceries)).toMatchObject({
        categoryIcon: 'shopping-cart',
        categoryColorSlot: 1,
      })
    })

    it("adds up a month's expenses by category, the largest first, and the rest as uncategorized", async () => {
      await db.insert(categories).values([
        { id: 2, name: 'Pets', icon: null, colorSlot: 6 },
        { id: 3, name: 'Bills', icon: 'receipt', colorSlot: 3 },
      ])
      await db.update(categories).set({ icon: 'shopping-cart', colorSlot: 1 }).where(eq(categories.id, 1))
      await addRow({ amount: 100, occurredAt: new Date(2026, 2, 1, 0, 0) })
      await addRow({ amount: 50.5, occurredAt: new Date(2026, 2, 31, 23, 59) })
      await addRow({ amount: 700, categoryId: 2, occurredAt: new Date(2026, 2, 5) })
      await addRow({ amount: 30, categoryId: null, occurredAt: new Date(2026, 2, 6) })
      await addRow({ amount: 700, categoryId: 3, occurredAt: new Date(2026, 2, 7) })

      expect(await fetchCategoryTotals(db, 2026, MARCH)).toEqual([
        { categoryId: 3, categoryName: 'Bills', categoryIcon: 'receipt', categoryColorSlot: 3, total: 700, count: 1 },
        { categoryId: 2, categoryName: 'Pets', categoryIcon: null, categoryColorSlot: 6, total: 700, count: 1 },
        {
          categoryId: 1,
          categoryName: 'Groceries',
          categoryIcon: 'shopping-cart',
          categoryColorSlot: 1,
          total: 150.5,
          count: 2,
        },
        {
          categoryId: null,
          categoryName: 'Uncategorized',
          categoryIcon: null,
          categoryColorSlot: null,
          total: 30,
          count: 1,
        },
      ])
      expect(await fetchCategoryTotals(db, 2026, MARCH + 1)).toEqual([])
    })

    it('adds up the last months, oldest first, over a new year, with ₹0 for a month without expenses', async () => {
      await addRow({ amount: 999, occurredAt: new Date(2025, 10, 30, 23, 59) })
      await addRow({ amount: 40, occurredAt: new Date(2025, 11, 1, 0, 0) })
      await addRow({ amount: 60, occurredAt: new Date(2025, 11, 31, 23, 59) })
      await addRow({ amount: 75, occurredAt: new Date(2026, 1, 28, 12, 0) })

      expect(await fetchMonthlyTotals(db, new Date(2026, 1, 28, 18, 0), 3)).toEqual([
        { year: 2025, month: 11, total: 100, count: 2 },
        { year: 2026, month: 0, total: 0, count: 0 },
        { year: 2026, month: 1, total: 75, count: 1 },
      ])
    })

    it('leaves deleted rows, transfers and money in out of both, and matches the list of the month', async () => {
      await addRow({ amount: 40, occurredAt: new Date(2026, 2, 4) })
      await addRow({ amount: 10, categoryId: null, occurredAt: new Date(2026, 2, 5) })
      await addRow({ amount: 700, occurredAt: new Date(2026, 2, 6), isTransfer: true })
      await addRow({ amount: 9000, occurredAt: new Date(2026, 2, 7), type: TRANSACTION_TYPE.Credit })
      await deleteTransaction(db, await addRow({ amount: 500, occurredAt: new Date(2026, 2, 8) }))

      const byCategory = await fetchCategoryTotals(db, 2026, MARCH)
      const [month] = await fetchMonthlyTotals(db, new Date(2026, MARCH, 20), 1)
      const list = await fetchExpensesByMonth(db, 2026, MARCH)

      expect(byCategory.map(({ total, count }) => [total, count])).toEqual([
        [40, 1],
        [10, 1],
      ])
      expect(month).toEqual({ year: 2026, month: MARCH, total: 50, count: 2 })
      expect(byCategory.reduce((sum, { total }) => sum + total, 0)).toBe(month.total)
      expect(list.reduce((sum, { amount }) => sum + amount, 0)).toBe(month.total)
    })

    it('inserts with the multi-source columns and no SMS', async () => {
      const id = await insertTransaction(db, {
        amount: 75,
        currency: 'INR',
        type: TRANSACTION_TYPE.Debit,
        categoryId: 1,
        merchantId: 1,
        occurredAt: new Date(2026, 2, 7, 10, 0),
        source: 'manual',
        account: '4321',
        refNumber: '612345678901',
      })

      const [stored] = await db.select().from(transactions).where(eq(transactions.id, id))
      expect(stored).toMatchObject({
        smsId: null,
        source: 'manual',
        sourceId: null,
        occurredAt: new Date(2026, 2, 7, 10, 0),
        account: '4321',
        refNumber: '612345678901',
      })
    })
  })
})
