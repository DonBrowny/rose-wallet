import {
  categories,
  merchantAliases,
  merchantCategoryGroups,
  merchants,
  TRANSACTION_TYPE,
  transactions,
} from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { asc, eq } from 'drizzle-orm'
import {
  addMerchantAlias,
  findMerchantByAliasKey,
  getMerchantAliases,
  mergeMerchants,
} from './merchant-aliases-repository'

// Synthetic merchant names only.
describe('merchant aliases repository', () => {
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
    const [row] = await db.insert(merchants).values({ name }).returning({ id: merchants.id })
    return row.id
  }

  async function addCategory(name: string): Promise<number> {
    const [row] = await db.insert(categories).values({ name }).returning({ id: categories.id })
    return row.id
  }

  async function addTransaction(merchantId: number, categoryId: number | null = null): Promise<number> {
    const [row] = await db
      .insert(transactions)
      .values({ amount: 120, type: TRANSACTION_TYPE.Debit, merchantId, categoryId, source: 'statement' })
      .returning({ id: transactions.id })
    return row.id
  }

  describe('findMerchantByAliasKey', () => {
    it('finds the merchant an alias points to', async () => {
      const id = await addMerchant('Sunrise Dairy')
      await addMerchantAlias(db, 'sunrise da', id)

      expect(await findMerchantByAliasKey(db, 'sunrise da')).toEqual({ id, name: 'Sunrise Dairy' })
    })

    it('returns null for an unknown key', async () => {
      expect(await findMerchantByAliasKey(db, 'asha sto')).toBeNull()
    })
  })

  describe('addMerchantAlias', () => {
    it('adds several aliases to one merchant', async () => {
      const id = await addMerchant('Sunrise Dairy')
      await addMerchantAlias(db, 'sunrise dairy', id)
      await addMerchantAlias(db, 'sunrise da', id)

      const aliases = await getMerchantAliases(db)
      expect(aliases.map((a) => [a.aliasKey, a.merchantId])).toEqual([
        ['sunrise dairy', id],
        ['sunrise da', id],
      ])
    })

    it('leaves a taken key with its merchant and returns that row', async () => {
      const first = await addMerchant('Sunrise Dairy')
      const second = await addMerchant('Sunrise Daily')
      await addMerchantAlias(db, 'sunrise da', first)

      const row = await addMerchantAlias(db, 'sunrise da', second)

      expect(row.merchantId).toBe(first)
      expect(await getMerchantAliases(db)).toHaveLength(1)
    })

    it('rejects an empty key', async () => {
      const id = await addMerchant('Sunrise Dairy')
      await expect(addMerchantAlias(db, '', id)).rejects.toThrow('empty alias key')
    })
  })

  describe('mergeMerchants', () => {
    it('moves aliases and transactions to the survivor and removes the other merchant', async () => {
      const survivor = await addMerchant('Sunrise Dairy')
      const removed = await addMerchant('SUNRISE DA')
      const other = await addMerchant('Asha Stores')
      await addMerchantAlias(db, 'sunrise dairy', survivor)
      await addMerchantAlias(db, 'sunrise da', removed)
      await addMerchantAlias(db, 'asha stores', other)
      const survivorTxn = await addTransaction(survivor)
      const movedTxns = [await addTransaction(removed), await addTransaction(removed)]
      const otherTxn = await addTransaction(other)

      await mergeMerchants(db, survivor, removed)

      const remaining = await db.select().from(merchants).orderBy(asc(merchants.id))
      expect(remaining.map((m) => m.id)).toEqual([survivor, other])

      const aliases = await db.select().from(merchantAliases)
      expect(aliases.filter((a) => a.merchantId === removed)).toEqual([])
      expect(await findMerchantByAliasKey(db, 'sunrise da')).toEqual({ id: survivor, name: 'Sunrise Dairy' })
      expect(await findMerchantByAliasKey(db, 'asha stores')).toMatchObject({ id: other })

      const txns = await db.select().from(transactions).orderBy(asc(transactions.id))
      expect(txns.filter((t) => t.merchantId === removed)).toEqual([])
      expect(txns.map((t) => [t.id, t.merchantId])).toEqual([
        [survivorTxn, survivor],
        [movedTxns[0], survivor],
        [movedTxns[1], survivor],
        [otherTxn, other],
      ])
    })

    it("keeps the survivor's category and drops the removed merchant's", async () => {
      const groceries = await addCategory('Groceries')
      const dining = await addCategory('Dining')
      const survivor = await addMerchant('Sunrise Dairy')
      const removed = await addMerchant('SUNRISE DA')
      await db.insert(merchantCategoryGroups).values([
        { merchantId: survivor, categoryId: groceries },
        { merchantId: removed, categoryId: dining },
      ])
      const movedTxn = await addTransaction(removed, dining)

      await mergeMerchants(db, survivor, removed)

      const groups = await db.select().from(merchantCategoryGroups)
      expect(groups.map((g) => [g.merchantId, g.categoryId])).toEqual([[survivor, groceries]])
      // A transaction's own category is the user's choice for that row and is left alone.
      const [txn] = await db.select().from(transactions).where(eq(transactions.id, movedTxn))
      expect(txn.categoryId).toBe(dining)
    })

    it("moves the removed merchant's category when the survivor has none", async () => {
      const dining = await addCategory('Dining')
      const survivor = await addMerchant('Sunrise Dairy')
      const removed = await addMerchant('SUNRISE DA')
      await db.insert(merchantCategoryGroups).values({ merchantId: removed, categoryId: dining })

      await mergeMerchants(db, survivor, removed)

      const groups = await db.select().from(merchantCategoryGroups)
      expect(groups.map((g) => [g.merchantId, g.categoryId])).toEqual([[survivor, dining]])
    })

    it('passes a foreign key check afterwards', async () => {
      const survivor = await addMerchant('Sunrise Dairy')
      const removed = await addMerchant('SUNRISE DA')
      const dining = await addCategory('Dining')
      await addMerchantAlias(db, 'sunrise da', removed)
      await addTransaction(removed)
      await db.insert(merchantCategoryGroups).values({ merchantId: removed, categoryId: dining })

      await mergeMerchants(db, survivor, removed)

      const violations = await local.client.execute('PRAGMA foreign_key_check')
      expect(violations.rows).toEqual([])
    })

    it('refuses to merge a merchant into itself', async () => {
      const id = await addMerchant('Sunrise Dairy')
      await expect(mergeMerchants(db, id, id)).rejects.toThrow('into itself')
    })

    it('refuses an unknown merchant and changes nothing', async () => {
      const survivor = await addMerchant('Sunrise Dairy')
      await addTransaction(survivor)

      await expect(mergeMerchants(db, survivor, 999)).rejects.toThrow('999 does not exist')
      await expect(mergeMerchants(db, 999, survivor)).rejects.toThrow('999 does not exist')
      expect(await db.select().from(merchants)).toHaveLength(1)
      const [txn] = await db.select().from(transactions)
      expect(txn.merchantId).toBe(survivor)
    })
  })
})
