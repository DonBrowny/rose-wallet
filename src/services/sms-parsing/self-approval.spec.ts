import {
  merchantAliases,
  merchants,
  patterns,
  patternSmsGroup,
  smsMessages,
  transactions,
  type FormatDecider,
  type NewTransaction,
  type PatternStatus,
} from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { encryptText, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { eq } from 'drizzle-orm'
import { settleFormatsByAdds } from './self-approval'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

// Synthetic messages only: a card spend.
const card = (amount: string, merchant: string) =>
  `INR ${amount} spent on DEMO Bank Card XX0000 on 18-Aug-26 at ${merchant}. Avl Lmt: INR 50,000.00.`
const TEMPLATE = card('<AMT>', '<MERCHANT>')
const NO_MERCHANT_PLACE = card('<AMT>', 'DEMO CAFE')

describe('settleFormatsByAdds', () => {
  const NOW = new Date(2026, 7, 18, 20)
  let local: LocalSqliteDb
  let dbFile: string

  beforeEach(async () => {
    setEncryptionSecret('test-secret')
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  async function format(
    status: PatternStatus = 'needs-review',
    decidedBy: FormatDecider | null = null,
    template = TEMPLATE
  ): Promise<number> {
    const [{ id }] = await local.db
      .insert(patterns)
      .values({ name: `f${Math.random()}`, groupingPattern: template, extractionPattern: template, status, decidedBy })
      .returning()
    return id
  }

  async function merchant(name: string): Promise<number> {
    const [existing] = await local.db.select().from(merchants).where(eq(merchants.name, name))
    if (existing) return existing.id
    const [{ id }] = await local.db.insert(merchants).values({ name }).returning()
    await local.db.insert(merchantAliases).values({ aliasKey: merchantLookupKey(name)!, merchantId: id })
    return id
  }

  /** A message of the format, and the expense the user added from it as a new one, unless `expense` says otherwise. */
  async function added(
    formatId: number,
    amount: number,
    name: string,
    { body = card(amount.toFixed(2), name), ...expense }: Partial<NewTransaction> & { body?: string } = {}
  ): Promise<number> {
    const [sms] = await local.db
      .insert(smsMessages)
      .values({
        sender: encryptText('AD-DEMOBK-S'),
        body: encryptText(body),
        dateTime: NOW,
        smsHash: `${Math.random()}`,
        matchStatus: 'matched',
      })
      .returning()
    await local.db.insert(patternSmsGroup).values({ patternId: formatId, smsId: sms.id })
    const [row] = await local.db
      .insert(transactions)
      .values({
        smsId: sms.id,
        source: 'sms',
        sourceId: sms.id,
        amount,
        type: 'debit',
        merchantId: await merchant(name),
        occurredAt: NOW,
        ...expense,
      })
      .returning()
    return row.id
  }

  const statusOf = async (id: number) => {
    const [row] = await local.db.select().from(patterns).where(eq(patterns.id, id))
    return [row.status, row.decidedBy]
  }

  it('approves a format after three Adds that it read right, and says it was Rose', async () => {
    const id = await format()
    await added(id, 120, 'DEMO CAFE')
    await added(id, 310, 'DEMO BOOKS')
    expect(await settleFormatsByAdds(local.db)).toEqual([])
    expect(await statusOf(id)).toEqual(['needs-review', null])

    await added(id, 95, 'DEMO CAFE')
    expect(await settleFormatsByAdds(local.db)).toEqual([id])
    expect(await statusOf(id)).toEqual(['approved', 'rose'])
    // Its template stays as it is, and a second look changes nothing.
    const [row] = await local.db.select().from(patterns).where(eq(patterns.id, id))
    expect(row.extractionPattern).toBe(TEMPLATE)
    expect(await settleFormatsByAdds(local.db)).toEqual([])
  })

  it.each<[string, Partial<NewTransaction> & { body?: string }]>([
    ['a scan added it', { addedByScanAt: NOW }],
    ['it joined an expense that was there', { source: 'statement', sourceId: 7 }],
    ['the expense is deleted', { deletedAt: NOW }],
    ['its message is no completed spend', { body: `${card('95.00', 'DEMO CAFE')} has been reversed` }],
    ['it is money in', { type: 'credit' }],
  ])('does not count an Add when %s', async (_, expense) => {
    const id = await format()
    await added(id, 120, 'DEMO CAFE')
    await added(id, 310, 'DEMO BOOKS')
    await added(id, 95, 'DEMO CAFE', expense)

    await settleFormatsByAdds(local.db)
    expect(await statusOf(id)).toEqual(['needs-review', null])
  })

  it('counts an expense that was recategorised, and stops at one whose amount or merchant the user edited', async () => {
    const id = await format()
    await added(id, 120, 'DEMO CAFE', { categoryId: null })
    await added(id, 310, 'DEMO BOOKS')
    await added(id, 95, 'DEMO CAFE')
    const edited = await added(id, 60, 'DEMO CAFE')
    await local.db.update(transactions).set({ amount: 66 }).where(eq(transactions.id, edited))

    await settleFormatsByAdds(local.db)
    expect(await statusOf(id)).toEqual(['needs-review', null])

    await local.db
      .update(transactions)
      .set({ amount: 60, merchantId: await merchant('Someone Else') })
      .where(eq(transactions.id, edited))
    await settleFormatsByAdds(local.db)
    expect(await statusOf(id)).toEqual(['needs-review', null])
  })

  it('counts Adds from before the update: nothing else is needed than the rows that were there', async () => {
    const id = await format()
    for (const [amount, name] of [
      [120, 'DEMO CAFE'],
      [310, 'DEMO BOOKS'],
      [95, 'DEMO CAFE'],
    ] as const)
      await added(id, amount, name, { createdAt: new Date(2025, 0, 1), updatedAt: new Date(2025, 0, 1) })

    expect(await settleFormatsByAdds(local.db)).toEqual([id])
  })

  it('takes its approval back when an Add goes, as after Undo of the third one', async () => {
    const id = await format()
    await added(id, 120, 'DEMO CAFE')
    await added(id, 310, 'DEMO BOOKS')
    const third = await added(id, 95, 'DEMO CAFE')
    await settleFormatsByAdds(local.db)
    await local.db.delete(transactions).where(eq(transactions.id, third))

    expect(await settleFormatsByAdds(local.db, [id])).toEqual([id])
    expect(await statusOf(id)).toEqual(['needs-review', null])
  })

  it.each<[string, PatternStatus, FormatDecider | null]>([
    ['the user approved', 'approved', 'user'],
    ['the user ignored', 'rejected', 'user'],
    ['the user brought back or asked about again', 'needs-review', 'user'],
    ['was approved before there were deciders', 'approved', null],
  ])('leaves a format alone that %s', async (_, status, decidedBy) => {
    const id = await format(status, decidedBy)
    await added(id, 120, 'DEMO CAFE')
    await added(id, 310, 'DEMO BOOKS')
    await added(id, 95, 'DEMO CAFE', { amount: 96 })
    await added(id, 60, 'DEMO CAFE')

    expect(await settleFormatsByAdds(local.db)).toEqual([])
    expect(await statusOf(id)).toEqual([status, decidedBy])
  })

  it('never approves a format without a place for the merchant, nor one of money in', async () => {
    const fixed = await format('needs-review', null, NO_MERCHANT_PLACE)
    const moneyIn = await format()
    await local.db.update(patterns).set({ type: 'credit' }).where(eq(patterns.id, moneyIn))
    for (const id of [fixed, moneyIn]) for (const amount of [1, 2, 3]) await added(id, amount, 'DEMO CAFE')

    expect(await settleFormatsByAdds(local.db)).toEqual([])
  })

  it('looks only at the formats it is given', async () => {
    const one = await format()
    const other = await format()
    for (const id of [one, other]) for (const amount of [1, 2, 3]) await added(id, amount, 'DEMO CAFE')

    expect(await settleFormatsByAdds(local.db, [other])).toEqual([other])
    expect(await statusOf(one)).toEqual(['needs-review', null])
  })
})
