import {
  merchantAliases,
  merchantAliasRejections,
  merchantCategoryGroups,
  merchants,
  screenshots,
  smsMessages,
  transactions,
} from '@/db/schema'
import {
  addMerchantAlias,
  mergeMerchants,
  rejectMerchantAlias,
  removeMerchantAlias,
  renameMerchant,
} from '@/services/database/merchant-aliases-repository'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { ingestTransactions } from '@/services/transaction-ingest/ingest-transactions'
import { loadKnownMerchants } from '@/services/transaction-ingest/known-merchants'
import { saveSmsTransaction } from '@/services/transaction-ingest/save-sms-transaction'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { resetPhone, shrinkTo } from '@/test-utils/phone-files'
import type { SharedPayment } from '@/types/shared-payment'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { eq } from 'drizzle-orm'
import { findNameOffer, rememberName, type NameOffer } from './remember-name'
import { addSharedPayment, undoSharedPayment, type SavedSharedPayment } from './save-shared-payment'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')

const READ = 'DEMO RETAIL PVT LTD'
const KEY = 'demo retail pvt ltd'
const TYPED = 'Demo Grocer'
const PAID = new Date(2026, 10, 14, 16, 5)
const BOX = { x: 0, y: 0, width: 10, height: 10 }
const PAYMENT: SharedPayment = {
  amount: 480,
  occurredAt: PAID,
  merchantName: TYPED,
  reference: '609218852764',
  bank: 'Demo Bank',
  account: '4321',
}

let dbFile: string
let local: LocalSqliteDb
let db: LocalSqliteDb['db']

beforeEach(async () => {
  resetPhone()
  setEncryptionSecret(generateSecret())
  jest.mocked(shrinkImage).mockImplementation(shrinkTo(Buffer.from('a receipt'), { width: 1080, height: 2400 }))
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  db = local.db
})

afterEach(() => {
  local.client.close()
  removeDbFile(dbFile)
})

async function everything() {
  return {
    transactions: await db.select().from(transactions),
    merchants: await db.select().from(merchants),
    names: await db.select().from(merchantAliases),
    rejected: await db.select().from(merchantAliasRejections),
    learned: await db.select().from(merchantCategoryGroups),
    screenshots: await db.select().from(screenshots),
  }
}

/** The payment is added under the name the user typed. */
async function add(merchantName = TYPED): Promise<SavedSharedPayment> {
  const shot = {
    image: { uri: 'file:///shared.png', width: 1080, height: 2400 },
    crop: BOX,
    marks: { amount: BOX },
    reading: { amount: 480 },
    app: 'gpay' as const,
  }
  const filed = { categoryId: null, isCategoryPicked: false }
  const saved = await addSharedPayment(db, { ...PAYMENT, merchantName }, filed, shot, null)
  if (typeof saved === 'string') throw new Error(`Not saved: ${saved}`)
  return saved
}
const offerOf = (saved: SavedSharedPayment, read = READ, typed = TYPED) =>
  findNameOffer(db, saved.transactionId, { read, typed })
const merchantOf = async ({ transactionId }: SavedSharedPayment) =>
  (await db.select().from(transactions).where(eq(transactions.id, transactionId)))[0].merchantId!

/** Adds it, and says yes. */
async function addAndRemember() {
  const saved = await add()
  const rememberedName = await rememberName(db, saved, (await offerOf(saved))!)
  expect(rememberedName).not.toBeNull()
  return { ...saved, rememberedName }
}

describe('the offer', () => {
  it('is for the merchant the expense was added under, and writes nothing', async () => {
    const saved = await add()
    const before = await everything()
    expect(await offerOf(saved)).toEqual({
      read: READ,
      typed: TYPED,
      key: KEY,
      merchantId: await merchantOf(saved),
      merchantName: TYPED,
    })
    expect(await everything()).toEqual(before)
  })

  it('names the merchant as Rose does, whatever other name of it was typed', async () => {
    await db.insert(merchants).values({ id: 7, name: 'Demo Grocer & Sons' })
    await addMerchantAlias(db, 'demo grocer', 7)
    expect(await offerOf(await add())).toMatchObject({ merchantId: 7, merchantName: 'Demo Grocer & Sons' })
  })

  it.each([
    ['no name on the receipt', '', TYPED],
    ['Unknown on the receipt', 'Unknown', TYPED],
    ['a number that the key leaves out', 'Savings account 12345678', TYPED],
    ['a handle with words around it', 'Demo Retail demo@okexample', TYPED],
    ['no name typed', READ, ''],
    ['a number typed that the key leaves out', READ, 'Demo Grocer 12345678'],
    ['the same name in other letters', 'Demo  GROCER.', TYPED],
  ])('is not there for %s', async (_, read, typed) => {
    expect(await offerOf(await add(typed), read, typed)).toBeNull()
  })

  it.each(['demo@okexample', '9876543210', 'A/c XX1234'])('is there for %s, a key of its own', async (read) => {
    expect(await offerOf(await add(), read)).toMatchObject({ key: read.toLowerCase() })
  })

  it.each([
    ['its name', async () => {}],
    ['another name of it', () => addMerchantAlias(db, KEY, 7)],
  ])('is not there when the receipt’s name is a merchant’s: %s', async (_, prepare) => {
    await db.insert(merchants).values({ id: 7, name: _ === 'its name' ? READ : 'Somebody' })
    await prepare()
    expect(await offerOf(await add())).toBeNull()
  })

  it('is not there when the user has said it is not this merchant’s, and is for another one', async () => {
    await db.insert(merchants).values([
      { id: 7, name: TYPED },
      { id: 8, name: 'Demo Bazaar' },
    ])
    await rejectMerchantAlias(db, KEY, 7)
    expect(await offerOf(await add())).toBeNull()
    await db.delete(transactions)
    expect(await offerOf(await add('Demo Bazaar'), READ, 'Demo Bazaar')).toMatchObject({ merchantId: 8 })
  })
})

describe('Yes', () => {
  it('has the next receipt, SMS and statement line with that name find the merchant', async () => {
    const merchantId = await merchantOf(await addAndRemember())
    expect((await loadKnownMerchants(db)).find(KEY)).toMatchObject({ merchantId, name: TYPED })

    const [{ id: smsId }] = await db
      .insert(smsMessages)
      .values({ sender: 'enc', body: 'enc', dateTime: PAID })
      .returning({ id: smsMessages.id })
    await saveSmsTransaction(db, {
      smsId,
      occurredAt: new Date(2026, 10, 20),
      sender: 'VM-DEMOBK-S',
      body: 'Rs.200.00 debited from A/c XX4321',
      amount: 200,
      type: 'debit',
      merchantName: READ,
      categoryName: 'Uncategorized',
      isCategoryPicked: false,
    })
    const row = {
      amount: 90,
      type: 'debit' as const,
      occurredAt: new Date(2026, 10, 25),
      narration: `UPI/DR/412345678901/${READ}/EXMP/demo@okexample/UPI`,
    }
    await ingestTransactions(
      db,
      { source: 'statement', sourceId: 1, rows: [row] },
      { encryptNarration: (text) => text }
    )
    const rows = await db.select().from(transactions)
    expect(rows.map((each) => [each.source, each.merchantId])).toEqual([
      ['screenshot', merchantId],
      ['sms', merchantId],
      ['statement', merchantId],
    ])
    expect(await db.select().from(merchants)).toHaveLength(1)
  })

  const meanwhile: [string, (offer: NameOffer, saved: SavedSharedPayment) => Promise<unknown>][] = [
    [
      'another merchant got the name',
      async () => {
        await db.insert(merchants).values({ id: 90, name: 'Somebody' })
        await addMerchantAlias(db, KEY, 90)
      },
    ],
    ['this merchant got it', ({ merchantId }) => addMerchantAlias(db, KEY, merchantId)],
    ['the user removed it from this merchant', ({ merchantId }) => removeMerchantAlias(db, KEY, merchantId)],
    [
      'the expense went to another merchant',
      async () => {
        await db.insert(merchants).values({ id: 90, name: 'Somebody' })
        await db.update(transactions).set({ merchantId: 90 })
      },
    ],
    [
      'the merchant was combined into another one',
      async ({ merchantId }) => {
        await db.insert(merchants).values({ id: 90, name: 'Somebody' })
        await mergeMerchants(db, 90, merchantId)
      },
    ],
    ['the expense was deleted', () => db.update(transactions).set({ deletedAt: PAID })],
  ]
  it.each(meanwhile)('writes nothing when %s meanwhile', async (_, change) => {
    const saved = await add()
    const offer = (await offerOf(saved))!
    await change(offer, saved)
    const before = await everything()
    expect(await rememberName(db, saved, offer)).toBeNull()
    expect(await everything()).toEqual(before)
  })

  it('goes with the merchant when that got another name meanwhile', async () => {
    const saved = await add()
    const offer = (await offerOf(saved))!
    await renameMerchant(db, offer.merchantId, 'Corner shop')
    expect(await rememberName(db, saved, offer)).toMatchObject({ merchantId: offer.merchantId })
  })
})

describe('Undo', () => {
  it('leaves nothing of it, also no rejection, so that Rose may ask again', async () => {
    const before = await everything()
    await undoSharedPayment(db, await addAndRemember())
    expect(await everything()).toEqual(before)
    expect(await offerOf(await add())).toMatchObject({ key: KEY })
  })

  it('leaves the names the merchant had, and the name it had for the receipt when that was there before', async () => {
    await db.insert(merchants).values({ id: 7, name: TYPED })
    await addMerchantAlias(db, 'demo grocer', 7)
    await addMerchantAlias(db, KEY, 7)
    const before = await everything()
    const saved = await add()
    expect(await offerOf(saved)).toBeNull()
    await undoSharedPayment(db, saved)
    expect(await everything()).toEqual(before)
  })

  it('takes the name back also when something else uses the merchant by now', async () => {
    const saved = await addAndRemember()
    const merchantId = await merchantOf(saved)
    await db.insert(transactions).values({ amount: 5, type: 'debit', source: 'manual', merchantId })
    await undoSharedPayment(db, saved)
    expect(await db.select().from(merchants)).toMatchObject([{ id: merchantId }])
    expect((await everything()).names).toEqual([])
  })

  it('leaves the name to the merchant it was combined into meanwhile', async () => {
    const saved = await addAndRemember()
    await db.insert(merchants).values({ id: 90, name: 'Somebody' })
    await mergeMerchants(db, 90, await merchantOf(saved))
    await undoSharedPayment(db, saved)
    expect((await everything()).names).toContainEqual(expect.objectContaining({ aliasKey: KEY, merchantId: 90 }))
  })
})
