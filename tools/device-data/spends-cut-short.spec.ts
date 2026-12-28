// Adding several spends of the SMS review together, linking the messages of payments Rose already has, and taking both
// back, when Android stops the app halfway: all of it or nothing. It runs on the app's own Drizzle driver, whose transactions end at the first await.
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

// What a scan does: more spends than one statement takes, and two messages of payments that are there. Of the first one
// everything is blank, and the second one has its own message, bank and account already.
describe('a scan that adds and links', () => {
  const ADDED = Array.from({ length: 60 }, (_, index) => 10 + index)
  const scanAt = new Date(9000)

  beforeEach(() => {
    const addSms = db.prepare('INSERT INTO sms_messages (id, sender, body, date_time) VALUES (?, ?, ?, 1)')
    for (const id of ADDED) addSms.run(id, 'x', 'x')
    db.exec(`
      INSERT INTO transactions (id, sms_id, amount, type, source, bank, account, created_at, updated_at) VALUES
        (1, NULL, 345, 'debit', 'screenshot', NULL, NULL, 5, 5),
        (2, 4, 90, 'debit', 'sms', 'Demo Bank', '0000', 6, 6);
    `)
  })

  const everything = () => ({
    messages: db.prepare('SELECT id, match_status, taken_back FROM sms_messages ORDER BY id').all(),
    expenses: db.prepare('SELECT * FROM transactions ORDER BY id').all(),
    links: db.prepare('SELECT * FROM scan_links ORDER BY sms_id').all(),
  })

  const scan = (app: ReturnType<typeof open>['app']) =>
    insertSmsTransactions(
      app,
      ADDED.map((id) => ({
        smsId: id,
        amount: id,
        currency: 'INR',
        type: TRANSACTION_TYPE.Debit,
        merchantId: 1,
        categoryId: 1,
        occurredAt: new Date(id * 1000),
        source: 'sms',
        sourceId: id,
        addedByScanAt: scanAt,
      })),
      [
        { smsId: 1, transactionId: 1, scanAt, fill: { smsId: 1, bank: 'HDFC Bank', account: '4321' } },
        { smsId: 2, transactionId: 2, scanAt, fill: {} },
      ]
    )

  // Two inserts and two updates of 60 and 62 rows, a link with what it fills, and a link that fills nothing.
  const WRITES = [0, 1, 2, 3, 4, 5, 6]

  it.each(WRITES)(
    'does nothing when it stops after %d of its writes, and all when it is done again',
    async (stopAt) => {
      const before = everything()
      await expect(scan(open(stopAt).app)).rejects.toThrow('killed')
      expect(everything()).toEqual(before)

      const { app, writes } = open()
      expect(await scan(app)).toHaveLength(60)
      expect(writes()).toBe(WRITES.length)
      const { messages, expenses, links } = everything()
      expect(expenses).toHaveLength(62)
      expect(expenses[0]).toMatchObject({ sms_id: 1, bank: 'HDFC Bank', account: '4321', updated_at: 5 })
      expect(expenses[1]).toEqual(before.expenses[1])
      expect(links).toMatchObject([
        { sms_id: 1, transaction_id: 1, scan_at: 9, filled: '["smsId","bank","account"]' },
        { sms_id: 2, transaction_id: 2, scan_at: 9, filled: '[]' },
      ])
      expect(messages.filter(({ match_status }) => match_status === 'matched')).toHaveLength(62)
    }
  )

  it.each([0, 1, 2, 3, 4])(
    'takes back nothing when it stops after %d of its writes, and all when done again',
    async (stopAt) => {
      const before = everything()
      const ids = await scan(open().app)
      const done = everything()
      await expect(takeBackSpends(open(stopAt).app, ids, [1, 2])).rejects.toThrow('killed')
      expect(everything()).toEqual(done)

      const { app, writes } = open()
      await takeBackSpends(app, ids, [1, 2])
      expect(writes()).toBe(5)
      const { messages, ...ledger } = everything()
      expect(ledger).toEqual({ expenses: before.expenses, links: [] })
      expect(messages.filter(({ taken_back }) => taken_back === 1)).toHaveLength(62)
      expect(messages.filter(({ match_status }) => match_status === 'matched')).toEqual([])
    }
  )

  it.each([0, 1, 2, 3])(
    'takes back an Add with the message that a later scan linked to it, or neither when it stops after %d writes',
    async (stopAt) => {
      const [id] = await insertSmsTransactions(open().app, [
        {
          smsId: 1,
          amount: 90,
          currency: 'INR',
          type: TRANSACTION_TYPE.Debit,
          merchantId: 1,
          categoryId: 1,
          occurredAt: new Date(1000),
          source: 'sms',
          sourceId: 1,
        },
      ])
      await insertSmsTransactions(open().app, [], [{ smsId: 2, transactionId: id, scanAt, fill: { bank: 'HDFC' } }])
      const done = everything()
      await expect(takeBackSpends(open(stopAt).app, [id])).rejects.toThrow('killed')
      expect(everything()).toEqual(done)

      const { app, writes } = open()
      await takeBackSpends(app, [id])
      expect(writes()).toBe(4)
      expect(everything().expenses.map((row) => row.id)).toEqual([1, 2])
      expect(everything().links).toEqual([])
      expect(everything().messages.slice(0, 2)).toMatchObject([
        { id: 1, match_status: 'unmatched', taken_back: 1 },
        { id: 2, match_status: 'unmatched', taken_back: 0 },
      ])
    }
  )

  it('links a message again over a link that was left behind', async () => {
    db.exec(`INSERT INTO scan_links (sms_id, transaction_id, scan_at, filled) VALUES (1, 2, 3, '["bank"]')`)
    await scan(open().app)
    expect(everything().links[0]).toMatchObject({ sms_id: 1, transaction_id: 1, scan_at: 9 })
  })
})
