import * as schema from '@/db/schema'
import { getFavoriteCategories } from '@/services/database/categories-repository'
import { getDrizzleDb } from '@/services/database/db'
import { fetchMessageFormats } from '@/services/database/message-formats-repository'
import { getPatterns } from '@/services/database/patterns-repository'
import {
  fetchCategoryTotals,
  fetchExpensesByMonth,
  fetchMonthlyTotals,
  fetchRecentExpenses,
} from '@/services/database/transactions-repository'
import { recomputeStaleGroupingPatterns } from '@/services/migrations/normalizer-recompute-migration'
import { findSureSpends } from '@/services/transaction-ingest/find-sure-spends'
import { paceState } from '@/theme/pace'
import { monthDays } from '@/utils/date/month-days'
import { summarizeMonth } from '@/utils/expense/summarize-month'
import { toMatchCandidates, triageSms } from '@/utils/pattern/triage-sms'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from './build-db'
import type { TestSms } from './device'
import { lastAppliedMigration, readJournal } from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'
import { paceSpend } from './pace-target'
import { seedData, type Seed } from './seed-types'
import { SEEDS } from './seeds'
import { BEFORE_CATEGORY_LOOKS, legacyCategories } from './seeds/legacy-categories'
import { messageFormats } from './seeds/message-formats'
import { PACE_BUDGET, paceAhead, paceOn, paceUnder, splitAmount } from './seeds/pace'
import { sixMonths } from './seeds/six-months'
import { standard } from './seeds/standard'
import { sureSpends } from './seeds/sure-spends'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

// Days at the month's edges: the 1st just after midnight, the 2nd, the middle, the last day of a long and of a
// short month.
const DAYS = [
  new Date(2026, 11, 1, 0, 3),
  new Date(2026, 11, 2, 8, 0),
  new Date(2026, 11, 20, 15, 30),
  new Date(2026, 11, 31, 23, 50),
  new Date(2027, 1, 28, 12, 0),
]
const MID_MONTH = DAYS[2]

let dir: string
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-db-spec-'))
})
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

function build(seed: Seed, now: Date, at?: string): DatabaseSync {
  const file = path.join(dir, `${seed.name}-${now.getTime()}.db`)
  buildDatabase(file, seed, { now, at })
  return new DatabaseSync(file)
}

/** The app's Drizzle handle on the database: the app's own queries then read the seed, as Home does. */
function asAppDb(db: DatabaseSync) {
  const app = drizzle(expoSqliteOn(db) as never, { schema })
  jest.mocked(getDrizzleDb).mockReturnValue(app as never)
  return app
}

async function homeData(db: DatabaseSync, now: Date) {
  const app = asAppDb(db)
  const month = await fetchExpensesByMonth(app, now.getFullYear(), now.getMonth())
  return {
    summary: summarizeMonth(month, now),
    recent: (await fetchRecentExpenses(app)).map((expense) => expense.merchantName),
    favorites: (await getFavoriteCategories()).map((category) => category.name),
  }
}

describe('buildDatabase', () => {
  it.each(SEEDS.map((seed) => [seed.name, seed] as const))('builds %s with all its rows', (_, seed) => {
    const db = build(seed, MID_MONTH)
    const data = seedData(seed, MID_MONTH)
    expect(db.prepare('SELECT count(*) AS n FROM categories').get()).toEqual({ n: data.categories.length })
    expect(db.prepare('SELECT count(*) AS n FROM transactions').get()).toEqual({ n: data.transactions.length })
    expect(db.prepare('SELECT count(*) AS n FROM patterns').get()).toEqual({ n: data.formats?.length ?? 0 })
    // No message text: no SMS rows, and no expense points at one.
    expect(db.prepare('SELECT count(*) AS n FROM sms_messages').get()).toEqual({ n: 0 })
    expect(db.prepare('SELECT count(*) AS n FROM transactions WHERE sms_id IS NOT NULL').get()).toEqual({ n: 0 })
  })

  it('builds message formats that the app reads, and does not recompute at start', async () => {
    const app = asAppDb(build(messageFormats, MID_MONTH))

    const formats = await fetchMessageFormats()
    expect(formats.map(({ id, status, messages }) => [id, status, messages])).toEqual([
      [1, 'needs-review', 0],
      [2, 'approved', 0],
      [3, 'rejected', 0],
    ])
    expect(await recomputeStaleGroupingPatterns(app as never)).toMatchObject({ recomputed: 0, deleted: 0 })
  })

  it('builds legacy-categories before 0007 by default: no look columns yet', () => {
    const db = build(legacyCategories, MID_MONTH)
    const columns = (db.prepare('PRAGMA table_info(categories)').all() as { name: string }[]).map((c) => c.name)
    expect(columns).not.toContain('color_slot')
    expect(lastAppliedMigration(db)).toBe(readJournal().find((entry) => entry.tag === BEFORE_CATEGORY_LOOKS)?.when)
  })

  it('builds a seed without looks at a later --at with no look chosen yet (-1)', () => {
    const db = build(legacyCategories, MID_MONTH, '0007')
    expect(db.prepare('SELECT DISTINCT color_slot AS slot FROM categories').all()).toEqual([{ slot: -1 }])
  })

  it('refuses looks at a schema without the look columns', () => {
    expect(() => build(standard, MID_MONTH, '0006')).toThrow('have a look, but this schema has none')
  })
})

describe('standard seed, read by the app', () => {
  it.each(DAYS.map((day) => [day.toString(), day] as const))('gives Home the same numbers on %s', async (_, now) => {
    const { summary, recent, favorites } = await homeData(build(standard, now), now)

    // Income, the transfer and the deleted expense are not counted; last month is not this month.
    expect(summary.count).toBe(17)
    expect(summary.total).toBe(32837)
    expect(summary.categoryTotals).toMatchObject({
      'Food & dining': 2081,
      Groceries: 1596,
      Transportation: 2312,
      Pets: 899,
    })
    expect(recent).toEqual(['Swiggy', 'Uber', 'BigBasket', 'Pet Planet', 'Zepto'])
    expect(favorites).toEqual(['Food & dining', 'Groceries', 'Transportation', 'Pets'])
  })

  it('puts nothing after the load time', () => {
    const now = DAYS[1]
    const db = build(standard, now)
    const { latest } = db.prepare('SELECT max(occurred_at) AS latest FROM transactions').get() as { latest: number }
    expect(latest * 1000).toBeLessThanOrEqual(now.getTime())
  })
})

describe('six-months seed, read by the app', () => {
  it.each(DAYS.map((day) => [day.toString(), day] as const))('gives History the same months on %s', async (_, now) => {
    const app = asAppDb(build(sixMonths, now))
    const months = await fetchMonthlyTotals(app, now, 6)

    // The income, the transfers, the deleted expenses and the seventh month back are not in them.
    expect(months.map(({ total }) => total)).toEqual([54200, 61840, 49300, 58750, 63120, 38420])
    expect(months.map(({ count }) => count)).toEqual([2, 2, 2, 2, 2, 7])
    for (const { year, month, total, count } of months) {
      const expenses = await fetchExpensesByMonth(app, year, month)
      expect(expenses.reduce((sum, { amount }) => sum + amount, 0)).toBe(total)
      expect(expenses).toHaveLength(count)
    }
  })

  it('gives Categories groups that add up to the month', async () => {
    const app = asAppDb(build(sixMonths, MID_MONTH))
    const totals = await fetchCategoryTotals(app, MID_MONTH.getFullYear(), MID_MONTH.getMonth())

    expect(totals.map(({ categoryName, total, count }) => [categoryName, total, count])).toEqual([
      ['Rent & home', 25000, 1],
      ['Groceries', 6340, 1],
      ['Bills', 2499.5, 1],
      ['Uncategorized', 2100.5, 1],
      ['Food & dining', 2000, 2],
      ['Pets', 480, 1],
    ])
    expect(totals.reduce((sum, { total }) => sum + total, 0)).toBe(38420)
  })
})

describe('pace seeds', () => {
  it.each([
    ['under', paceUnder],
    ['on', paceOn],
    ['ahead', paceAhead],
  ] as const)('spend this month what puts Home on %s', async (target, seed) => {
    for (const now of [new Date(2026, 11, 4, 9), MID_MONTH, new Date(2026, 11, 30, 22), new Date(2027, 1, 27, 8)]) {
      const { summary } = await homeData(build(seed, now), now)
      const days = monthDays(now)
      expect(summary.total).toBe(paceSpend(target, PACE_BUDGET, days))
      expect(paceState({ spent: summary.total, budget: PACE_BUDGET, ...days })).toBe(target)
      expect(seed.expectation?.(now).skip).toBeUndefined()
    }
  })

  it('says to skip on a day the state cannot be reached', () => {
    const expectation = paceUnder.expectation?.(new Date(2026, 11, 2, 9))
    expect(expectation?.skip).toContain('"fresh"')
    expect(expectation?.message).toContain('Fresh month')
  })

  it('splits the total into whole rupees that add up exactly', () => {
    expect(splitAmount(10001, [0.5, 0.25, 0.25])).toEqual([5000, 2500, 2501])
    expect(splitAmount(7, [1, 1, 1]).reduce((a, b) => a + b)).toBe(7)
  })
})

describe('sure-spends seed, read by the app', () => {
  it.each(DAYS.map((day) => [day.toString(), day] as const))(
    'makes Rose sure of the bill and the food of its messages, with their format approved, on %s',
    async (_, now) => {
      const app = asAppDb(build(sureSpends, now))
      const file = path.join(__dirname, '../../.maestro/sms/sure-spends.json')
      const messages = JSON.parse(fs.readFileSync(file, 'utf8')) as TestSms[]
      const sms = messages.map(({ sender, body }, index) => ({
        id: String(index),
        body: body.replace('<ACCOUNT>', '4821'),
        address: sender,
        date: now.getTime(),
        read: true,
        type: 1,
      }))
      const { active } = await getPatterns()
      const { extracted } = triageSms(sms, { activeCandidates: toMatchCandidates(active), rejectedCandidates: [] })
      const spends = extracted.map(({ amount, merchantRaw = '' }) => ({ amount, merchantRaw }))

      expect(spends).toEqual([
        { amount: 799, merchantRaw: 'DEMO WALLET' },
        { amount: 512, merchantRaw: 'DEMO WALLET' },
        { amount: 655, merchantRaw: 'DEMO GARAGE' },
        { amount: 140, merchantRaw: 'DEMO TIFFIN' },
      ])
      expect((await findSureSpends(app, spends)).map(({ sure }) => sure)).toEqual([
        { merchantId: 2, namesakeIds: [2], categoryId: 2 },
        null,
        null,
        { merchantId: 1, namesakeIds: [1], categoryId: 1 },
      ])
      expect(await fetchExpensesByMonth(app, now.getFullYear(), now.getMonth())).toEqual([])
    }
  )
})
