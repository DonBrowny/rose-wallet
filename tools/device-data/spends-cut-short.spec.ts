// Adding several spends of the SMS review together, and taking them back, when Android stops the app halfway: all of it
// or nothing. It runs on the app's own Drizzle driver, whose transactions end at the first await.
import * as schema from '@/db/schema'
import { SMS_MATCH_STATUS, TRANSACTION_TYPE } from '@/db/schema'
import { insertSmsTransactions, takeBackSpends } from '@/services/database/transactions-repository'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import { DatabaseSync } from 'node:sqlite'
import { applyMigrations, readMigrations } from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

const IDS = [1, 2, 3]

let db: DatabaseSync

/** The app's database, which stops at the write number `stopAt`, as if the app were killed before it. */
function open(stopAt = Infinity) {
  let writes = 0
  const sqlite = expoSqliteOn(db)
  const prepareSync: typeof sqlite.prepareSync = (sql) => {
    if (/^(insert|update|delete)/i.test(sql) && ++writes > stopAt) throw new Error('killed')
    return sqlite.prepareSync(sql)
  }
  return { app: drizzle({ ...sqlite, prepareSync } as never, { schema }), writes: () => writes }
}

beforeEach(() => {
  db = new DatabaseSync(':memory:')
  applyMigrations(db, readMigrations())
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(`
    INSERT INTO categories (id, name) VALUES (1, 'Food');
    INSERT INTO merchants (id, name) VALUES (1, 'Swiggy');
    INSERT INTO sms_messages (id, sender, body, date_time) VALUES (1, 'a', 'a', 1), (2, 'b', 'b', 2), (3, 'c', 'c', 3), (4, 'd', 'd', 4);
  `)
})

afterEach(() => db.close())

const stored = () => ({
  messages: db.prepare('SELECT id, match_status, taken_back FROM sms_messages ORDER BY id').all(),
  expenses: db.prepare('SELECT sms_id, amount, added_by_scan_at FROM transactions ORDER BY sms_id').all(),
})

const add = (app: ReturnType<typeof open>['app']) =>
  insertSmsTransactions(
    app,
    IDS.map((id) => ({
      smsId: id,
      amount: id * 100,
      currency: 'INR',
      type: TRANSACTION_TYPE.Debit,
      merchantId: 1,
      categoryId: 1,
      occurredAt: new Date(id * 1000),
      source: 'sms',
      sourceId: id,
    }))
  )

it.each([0, 1])('adds none when it stops after %d of its writes, and all when it is done again', async (stopAt) => {
  const before = stored()
  await expect(add(open(stopAt).app)).rejects.toThrow('killed')
  expect(stored()).toEqual(before)

  const { app, writes } = open()
  const ids = await add(app)
  expect(writes()).toBe(2)
  expect(ids).toHaveLength(3)
  expect(stored().expenses).toHaveLength(3)
  expect(stored().messages.map(({ match_status }) => match_status)).toEqual([
    ...IDS.map(() => SMS_MATCH_STATUS.Matched),
    SMS_MATCH_STATUS.Unmatched,
  ])
})

it.each([0, 1])('takes back none when it stops after %d of its writes, and all when done again', async (stopAt) => {
  const ids = await add(open().app)
  const added = stored()
  await expect(takeBackSpends(open(stopAt).app, ids)).rejects.toThrow('killed')
  expect(stored()).toEqual(added)

  const { app, writes } = open()
  await takeBackSpends(app, ids)
  expect(writes()).toBe(2)
  expect(stored().expenses).toEqual([])
  expect(stored().messages).toMatchObject([
    ...IDS.map((id) => ({ id, match_status: SMS_MATCH_STATUS.Unmatched, taken_back: 1 })),
    { id: 4, match_status: SMS_MATCH_STATUS.Unmatched, taken_back: 0 },
  ])
})
