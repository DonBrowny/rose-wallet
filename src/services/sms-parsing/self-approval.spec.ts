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
import { approvesItself, readAdd, settleFormatsByAdds, type AddOfFormat } from './self-approval'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

// Synthetic messages only: a card spend, and the same format read with the card's limit as its amount.
const card = (amount: string, merchant: string) =>
  `INR ${amount} spent on DEMO Bank Card XX0000 on 18-Aug-26 at ${merchant}. Avl Lmt: INR 50,000.00.`
const TEMPLATE = card('<AMT>', '<MERCHANT>')
const READS_THE_LIMIT = 'INR 1.00 spent on DEMO Bank Card XX0000 on 18-Aug-26 at <MERCHANT>. Avl Lmt: INR <AMT>.'
/** Tagged wrong: it reads the bank's name as the merchant. */
const READS_THE_BANK = 'INR <AMT> spent on <MERCHANT> Card XX0000 on 18-Aug-26 at DEMO CAFE. Avl Lmt: INR 50,000.00.'
const NO_MERCHANT_PLACE = card('<AMT>', 'DEMO CAFE')

const add = (amount: number, merchant: string | null, body = card(amount.toFixed(2), merchant ?? 'DEMO CAFE')) => ({
  body,
  amount,
  merchant: merchant === null ? null : { name: merchant, aliasKeys: [] },
})

describe('readAdd', () => {
  it('is right when the template reads the amount to the paisa and the merchant by its name', () => {
    expect(readAdd(TEMPLATE, add(480.5, 'DEMO CAFE'))).toBe('right')
    expect(readAdd(TEMPLATE, add(480.5, 'Demo  Cafe', card('480.50', 'DEMO CAFE')))).toBe('right')
  })

  it('is right by another name of the merchant', () => {
    const renamed: AddOfFormat = {
      body: card('99.00', 'DEMO CAFE HSR'),
      amount: 99,
      merchant: { name: 'Demo Cafe', aliasKeys: [merchantLookupKey('DEMO CAFE HSR')!] },
    }
    expect(readAdd(TEMPLATE, renamed)).toBe('right')
  })

  it('is wrong when the user corrected the amount or the merchant, or left the merchant out', () => {
    expect(readAdd(TEMPLATE, add(480, 'DEMO CAFE', card('480.01', 'DEMO CAFE')))).toBe('wrong')
    expect(readAdd(TEMPLATE, add(480, 'Other Shop', card('480.00', 'DEMO CAFE')))).toBe('wrong')
    expect(readAdd(TEMPLATE, add(480, null, card('480.00', 'DEMO CAFE')))).toBe('wrong')
    expect(readAdd(READS_THE_BANK, add(480, 'DEMO CAFE', card('480.00', 'DEMO CAFE')))).toBe('wrong')
  })

  it('counts no message that is no completed spend, or that the template reads no amount in', () => {
    const reversed = `${card('480.00', 'DEMO CAFE')} has been reversed`
    expect(readAdd(TEMPLATE, add(480, 'DEMO CAFE', reversed))).toBe('not counted')
    expect(readAdd(TEMPLATE, add(480, 'DEMO CAFE', 'Rs.480.00 paid to DEMO CAFE from A/c XX0000'))).toBe('not counted')
  })
})

describe('approvesItself', () => {
  const right = [add(120, 'DEMO CAFE'), add(310, 'DEMO BOOKS'), add(95, 'DEMO CAFE')]

  it('after three Adds that it read right, not two', () => {
    expect(approvesItself(TEMPLATE, right.slice(0, 2))).toBe(false)
    expect(approvesItself(TEMPLATE, right)).toBe(true)
  })

  it('never when one reads another amount or merchant than the expense has now', () => {
    expect(approvesItself(TEMPLATE, [...right, add(99, 'Corrected', card('99.00', 'DEMO CAFE'))])).toBe(false)
  })

  it('never when its template reads the card’s limit or a wrong name, once the user corrected one of the three', () => {
    const three = [120, 310, 95].map((amount) => add(amount, 'DEMO CAFE', card(amount.toFixed(2), 'DEMO CAFE')))
    // #268: a template whose amount stands on the limit reads nothing, so no Add counts.
    expect(three.map((each) => readAdd(READS_THE_LIMIT, each))).toEqual(['not counted', 'not counted', 'not counted'])
    expect(approvesItself(READS_THE_LIMIT, three)).toBe(false)
    // Two the user kept as the template read them ("DEMO Bank"), and one they corrected to the shop.
    const kept = [
      add(120, 'DEMO Bank', card('120.00', 'DEMO CAFE')),
      add(310, 'DEMO Bank', card('310.00', 'DEMO CAFE')),
    ]
    expect(approvesItself(READS_THE_BANK, [...kept, add(60, 'DEMO Bank', card('60.00', 'DEMO CAFE'))])).toBe(true)
    expect(approvesItself(READS_THE_BANK, [...kept, three[2]])).toBe(false)
  })

  it('never without a place for the merchant in its template', () => {
    expect(approvesItself(NO_MERCHANT_PLACE, [add(1, 'DEMO CAFE'), add(2, 'DEMO CAFE'), add(3, 'DEMO CAFE')])).toBe(
      false
    )
  })
})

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
