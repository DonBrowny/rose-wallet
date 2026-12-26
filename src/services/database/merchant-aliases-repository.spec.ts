import {
  categories,
  merchantAliases,
  merchantCategoryGroups,
  merchants,
  TRANSACTION_TYPE,
  transactions,
} from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { MerchantCategorySetting } from '@/utils/expense/sure-category'
import { asc, eq } from 'drizzle-orm'
import {
  addMerchantAlias,
  findMerchantByAliasKey,
  findMerchantByAnyName,
  getMerchantAliases,
  getMerchantAliasRejections,
  mergeMerchants,
  rejectMerchantAlias,
  removeMerchantAlias,
  renameMerchant,
} from './merchant-aliases-repository'
import { getMerchantSetting, setMerchantCategorySetting } from './merchants-repository'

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

    it('sends both names to the survivor, also when the merchants have no other names or one was someone else’s', async () => {
      const survivor = await addMerchant('Swiggy')
      const removed = await addMerchant('SWIGGY INSTAMART')
      const other = await addMerchant('Bundl')
      await addMerchantAlias(db, 'swiggy instamart', other)

      await mergeMerchants(db, survivor, removed)

      expect(await findMerchantByAliasKey(db, 'swiggy instamart')).toMatchObject({ id: survivor })
      expect(await findMerchantByAliasKey(db, 'swiggy')).toMatchObject({ id: survivor })
    })

    it('forgets the answers that contradict it, and keeps the others', async () => {
      const survivor = await addMerchant('Swiggy')
      const removed = await addMerchant('SWIGGY INSTAMART')
      await rejectMerchantAlias(db, 'swiggy instamart', survivor)
      await rejectMerchantAlias(db, 'swiggy', removed)
      await rejectMerchantAlias(db, 'swiggy genie', removed)

      await mergeMerchants(db, survivor, removed)

      expect((await getMerchantAliasRejections(db)).map(({ aliasKey, merchantId }) => [aliasKey, merchantId])).toEqual([
        ['swiggy genie', survivor],
      ])
    })

    it.each([
      ['automatic', 'automatic', 'automatic'],
      ['automatic', 'always-ask', 'always-ask'],
      ['always-ask', 'automatic', 'always-ask'],
      ['food', 'always-ask', 'food'],
      ['always-ask', 'food', 'always-ask'],
      ['food', 'groceries', 'food'],
      ['automatic', 'groceries', 'groceries'],
    ])('with %s for the survivor and %s for the other: %s', async (kept, gone, left) => {
      const ids: Record<string, number> = { food: await addCategory('Food'), groceries: await addCategory('Groceries') }
      const setting = (name: string) =>
        ids[name] ? { categoryId: ids[name] } : (name as Exclude<MerchantCategorySetting, object>)
      const survivor = await addMerchant('Swiggy')
      const removed = await addMerchant('SWIGGY INSTAMART')
      await setMerchantCategorySetting(db, survivor, setting(kept))
      await setMerchantCategorySetting(db, removed, setting(gone))

      await mergeMerchants(db, survivor, removed)

      expect(await getMerchantSetting(db, survivor)).toEqual(setting(left))
    })
  })

  describe('renameMerchant', () => {
    it('keeps the old name as one of its names', async () => {
      const id = await addMerchant('SWIGGY LTD')
      await renameMerchant(db, id, '  Swiggy ')

      expect(await db.select().from(merchants)).toMatchObject([{ id, name: 'Swiggy' }])
      expect(await findMerchantByAliasKey(db, 'swiggy ltd')).toEqual({ id, name: 'Swiggy' })
    })

    it('adds no name for a change of capitals, and leaves an old name that went to another merchant there', async () => {
      const id = await addMerchant('SWIGGY')
      const other = await addMerchant('Bundl')
      await addMerchantAlias(db, 'swiggy', other)

      await renameMerchant(db, id, 'Swiggy')
      expect(await getMerchantAliases(db)).toHaveLength(1)
      await renameMerchant(db, id, 'Food orders')
      expect(await findMerchantByAliasKey(db, 'swiggy')).toMatchObject({ id: other })
    })

    it('takes back an answer that the new name is not the merchant’s', async () => {
      const id = await addMerchant('Bundl')
      await rejectMerchantAlias(db, 'swiggy', id)
      await renameMerchant(db, id, 'Swiggy')
      expect(await getMerchantAliasRejections(db)).toEqual([])
    })

    it('refuses a name that finds no merchant', async () => {
      const id = await addMerchant('Swiggy')
      for (const name of ['', '!!', 'Unknown']) {
        await expect(renameMerchant(db, id, name)).rejects.toThrow('names no merchant')
      }
      await expect(renameMerchant(db, 999, 'Zomato')).rejects.toThrow('does not exist')
      expect(await db.select().from(merchants)).toMatchObject([{ name: 'Swiggy' }])
    })
  })

  describe('removeMerchantAlias', () => {
    it('takes the name from this merchant only, and remembers that it is not its name', async () => {
      const swiggy = await addMerchant('Swiggy')
      const zomato = await addMerchant('Zomato')
      await addMerchantAlias(db, 'zomato ltd', swiggy)
      await addMerchantAlias(db, 'zomato', zomato)
      const spend = await addTransaction(swiggy)

      await removeMerchantAlias(db, 'zomato ltd', swiggy)
      await removeMerchantAlias(db, 'zomato', swiggy)

      expect((await getMerchantAliases(db)).map(({ aliasKey }) => aliasKey)).toEqual(['zomato'])
      expect(await getMerchantAliasRejections(db)).toMatchObject([
        { aliasKey: 'zomato ltd', merchantId: swiggy },
        { aliasKey: 'zomato', merchantId: swiggy },
      ])
      expect(await db.select().from(transactions)).toMatchObject([{ id: spend, merchantId: swiggy }])
    })
  })

  describe('findMerchantByAnyName', () => {
    it('finds a merchant by its name in any capitals, then by its other names', async () => {
      const id = await addMerchant('Swiggy')
      await addMerchantAlias(db, 'swiggy instamart', id)

      expect(await findMerchantByAnyName(db, 'SWIGGY')).toMatchObject({ id })
      expect(await findMerchantByAnyName(db, 'Swiggy  Instamart')).toMatchObject({ id })
      expect(await findMerchantByAnyName(db, 'Zomato')).toBeNull()
    })
  })
})
