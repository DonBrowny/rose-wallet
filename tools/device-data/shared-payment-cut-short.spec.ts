// Saving a shared payment and taking it back (#220) when Android ends the app halfway: all of it or nothing, so that the
// screenshot can be shared again and adds nothing twice. It runs on the app's own Drizzle driver, whose transactions end
// at the first await.
import * as schema from '@/db/schema'
import { shrinkImage } from '@/services/image-reader/image-reader'
import type { NewKeptScreenshot } from '@/services/screenshots/screenshots'
import { findRecorded } from '@/services/shared-payment/find-recorded'
import { findNameOffer, rememberName } from '@/services/shared-payment/remember-name'
import {
  addSharedPayment,
  joinSharedPayment,
  undoSharedPayment,
  type Filed,
  type SavedSharedPayment,
} from '@/services/shared-payment/save-shared-payment'
import { phoneFiles, resetPhone, shrinkTo } from '@/test-utils/phone-files'
import type { SharedPayment } from '@/types/shared-payment'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import { DatabaseSync } from 'node:sqlite'
import { applyMigrations, readMigrations } from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')

const PAYMENT: SharedPayment = {
  amount: 480,
  occurredAt: new Date(2026, 10, 14, 16, 5),
  merchantName: 'Blue Tokai Coffee',
  reference: '609218852764',
  bank: 'Demo Bank',
  account: '4321',
}
const BOX = { x: 0, y: 0, width: 10, height: 10 }
const SHOT: NewKeptScreenshot = {
  image: { uri: 'file:///shared.png', width: 1080, height: 2400 },
  crop: BOX,
  marks: { amount: BOX },
  reading: { amount: 480 },
  app: 'gpay',
}
/** A new merchant and a picked category: the most there is to write. */
const FILED: Filed = { categoryId: 1, isCategoryPicked: true }
const TABLES = ['transactions', 'merchants', 'merchant_aliases', 'merchant_category_groups', 'screenshots']

let db: DatabaseSync

/** The app's database, which stops at the write number `stopAt`, as if the app were ended before it. */
function open(stopAt = Infinity) {
  let writes = 0
  const sqlite = expoSqliteOn(db)
  const prepareSync: typeof sqlite.prepareSync = (sql) => {
    if (/^(insert|update|delete)/i.test(sql) && ++writes > stopAt) throw new Error('killed')
    return sqlite.prepareSync(sql)
  }
  return { app: drizzle({ ...sqlite, prepareSync } as never, { schema }) as never, writes: () => writes }
}

beforeEach(() => {
  resetPhone()
  setEncryptionSecret(generateSecret())
  jest.mocked(shrinkImage).mockImplementation(shrinkTo(Buffer.from('a receipt'), { width: 1080, height: 2400 }))
  db = new DatabaseSync(':memory:')
  applyMigrations(db, readMigrations())
  db.exec(`INSERT INTO categories (id, name) VALUES (1, 'Food'), (2, 'Shopping')`)
})

afterEach(() => db.close())

const stored = () => ({
  rows: Object.fromEntries(TABLES.map((table) => [table, db.prepare(`SELECT * FROM ${table}`).all()])),
  files: phoneFiles(),
})

const add = (app: never) => addSharedPayment(app, PAYMENT, FILED, SHOT, null) as Promise<SavedSharedPayment>
async function join(app: never) {
  const recorded = await findRecorded(app, PAYMENT)
  return joinSharedPayment(app, PAYMENT, recorded!, FILED, SHOT) as Promise<SavedSharedPayment>
}

const typed = () =>
  db.exec(`INSERT INTO transactions (id, amount, type, source, occurred_at, created_at, updated_at)
    VALUES (7, 480, 'debit', 'manual', ${PAYMENT.occurredAt.getTime() / 1000}, 1, 1)`)

describe.each([
  ['a new expense', () => {}, add, 5],
  ['an expense that was there', typed, join, 5],
])('%s', (_, prepare, save, count) => {
  beforeEach(prepare)

  it('is saved in one go, and none of it when it stops before any of its writes', async () => {
    const before = stored()
    for (let stopAt = 0; stopAt < count; stopAt++) {
      await expect(save(open(stopAt).app)).rejects.toThrow('killed')
      expect(stored()).toEqual(before)
    }

    // Shared again.
    const { app, writes } = open()
    await save(app)
    expect(writes()).toBe(count)
    const { rows, files } = stored()
    expect(rows.transactions).toHaveLength(1)
    expect(rows.merchants).toHaveLength(1)
    expect(rows.merchant_aliases).toMatchObject([{ merchant_id: 1 }])
    expect(rows.merchant_category_groups).toMatchObject([{ merchant_id: 1, category_id: 1 }])
    expect(rows.transactions).toMatchObject([{ merchant_id: 1, category_id: 1, ref_number: PAYMENT.reference }])
    expect(rows.screenshots).toMatchObject([{ transaction_id: (rows.transactions[0] as { id: number }).id }])
    expect(files).toHaveLength(1)
  })

  it('is taken back in one go, too', async () => {
    const before = stored()
    const saved = await save(open().app)
    const added = stored()
    for (let stopAt = 0; stopAt < count; stopAt++) {
      await expect(undoSharedPayment(open(stopAt).app, saved)).rejects.toThrow('killed')
      expect(stored()).toEqual(added)
    }

    const { app, writes } = open()
    await undoSharedPayment(app, saved)
    expect(writes()).toBe(count)
    expect(stored()).toEqual(before)
  })
})

it('takes a new expense back with the message that a scan linked to it, or neither', async () => {
  db.exec(`INSERT INTO sms_messages (id, sender, body, date_time) VALUES (1, 'a', 'a', 1)`)
  const messages = () => ({
    sms: db.prepare('SELECT id, match_status, taken_back FROM sms_messages').all(),
    links: db.prepare('SELECT * FROM scan_links').all(),
  })
  const before = { ...stored(), ...messages() }
  const saved = await add(open().app)
  db.exec(`INSERT INTO scan_links (sms_id, transaction_id, scan_at, filled) VALUES (1, ${saved.transactionId}, 1, '[]');
    UPDATE sms_messages SET match_status = 'matched'; UPDATE transactions SET sms_id = 1`)
  const linked = { ...stored(), ...messages() }
  for (let stopAt = 0; stopAt < 7; stopAt++) {
    await expect(undoSharedPayment(open(stopAt).app, saved)).rejects.toThrow('killed')
    expect({ ...stored(), ...messages() }).toEqual(linked)
  }

  const { app, writes } = open()
  await undoSharedPayment(app, saved)
  expect(writes()).toBe(7)
  // It waits as if no scan had linked it: the user did not take it back.
  expect({ ...stored(), ...messages() }).toEqual(before)
})

it('takes a remembered name back with its expense, or neither', async () => {
  const before = stored()
  const saved = await add(open().app)
  const names = { read: 'DEMO RETAIL PVT LTD', typed: PAYMENT.merchantName }
  const rememberedName = await rememberName(
    open().app,
    saved,
    (await findNameOffer(open().app, saved.transactionId, names))!
  )
  const remembered = stored()
  expect(remembered.rows.merchant_aliases).toHaveLength(2)
  for (let stopAt = 0; stopAt < 6; stopAt++) {
    await expect(undoSharedPayment(open(stopAt).app, { ...saved, rememberedName })).rejects.toThrow('killed')
    expect(stored()).toEqual(remembered)
  }

  const { app, writes } = open()
  await undoSharedPayment(app, { ...saved, rememberedName })
  expect(writes()).toBe(6)
  expect(stored()).toEqual(before)
})

it('finds the expense of a save whose end was never seen, and adds nothing', async () => {
  // Ended right after the writes, before the sheet could say so: the user shares it again.
  await add(open().app)
  const before = stored()
  const recorded = await findRecorded(open().app, PAYMENT)
  expect(recorded).toMatchObject({ kind: 'same', hasScreenshot: true })
  expect(await addSharedPayment(open().app, PAYMENT, FILED, SHOT, null)).toBe('changed')
  expect(stored()).toEqual(before)
})
