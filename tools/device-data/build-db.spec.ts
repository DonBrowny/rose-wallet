import * as schema from '@/db/schema'
import { merchants } from '@/db/schema'
import { getFavoriteCategories } from '@/services/database/categories-repository'
import { getDrizzleDb } from '@/services/database/db'
import { fetchMessageFormats } from '@/services/database/message-formats-repository'
import { formatDirectionMigration } from '@/services/migrations/format-direction-migration'
import { getPatterns } from '@/services/database/patterns-repository'
import {
  fetchCategoryTotals,
  fetchExpenseDetail,
  fetchExpensesByMonth,
  fetchMonthlyTotals,
  fetchRecentExpenses,
} from '@/services/database/transactions-repository'
import { recomputeStaleGroupingPatterns } from '@/services/migrations/normalizer-recompute-migration'
import { SMSDataExtractor } from '@/services/sms-parsing/sms-data-extractor-service'
import { findSureSpends } from '@/services/transaction-ingest/find-sure-spends'
import { loadKnownMerchants } from '@/services/transaction-ingest/known-merchants'
import { paceState } from '@/theme/pace'
import { monthDays } from '@/utils/date/month-days'
import { summarizeMonth } from '@/utils/expense/summarize-month'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { findFormat, formatQueryOf, toMatchCandidates, triageSms } from '@/utils/pattern/triage-sms'
import { matchPattern } from '@/utils/pattern/match-pattern'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { draftPatterns, redraftPattern } from '@/services/sms-parsing/draft-patterns'
import { approvesItself } from '@/utils/pattern/approves-itself'
import { isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { candidateTemplates, mostRight } from '@/utils/pattern/build-template-from-labels'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
import { hasStoppedReading } from '@/utils/pattern/stopped-reading'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from './build-db'
import { fillIn, type TestSms } from './device'
import { lastAppliedMigration, readJournal } from './migrations'
import { expoSqliteOn } from './node-expo-sqlite'
import { paceSpend } from './pace-target'
import { seedData, type Seed } from './seed-types'
import { SEEDS } from './seeds'
import { BEFORE_CATEGORY_LOOKS, legacyCategories } from './seeds/legacy-categories'
import { messageFormats } from './seeds/message-formats'
import { review } from './seeds/review'
import { PACE_BUDGET, paceAhead, paceOn, paceUnder, splitAmount } from './seeds/pace'
import { screenshots } from './seeds/screenshots'
import { sixMonths } from './seeds/six-months'
import { standard } from './seeds/standard'
import { recentCategory } from './seeds/recent-category'
import { sureSpends } from './seeds/sure-spends'
import { merchantBesideDate } from './seeds/merchant-beside-date'
import { alikeFormats } from './seeds/alike-formats'
import { oldDrafts } from './seeds/old-drafts'
import { stoppedFormat } from './seeds/stopped-format'
import { ignoredFormat } from './seeds/ignored-format'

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
    expect(await formatDirectionMigration.shouldRun()).toBe(false)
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

describe('screenshots seed, read by the app', () => {
  it('has the source in the lists, and a UPI reference only where it is one', async () => {
    const app = asAppDb(build(screenshots, MID_MONTH))
    const recent = await fetchRecentExpenses(app)
    expect(recent.map(({ id, source }) => [id, source])).toEqual([
      [1, 'screenshot'],
      [2, 'statement'],
      [3, 'manual'],
      [4, 'manual'],
      [5, 'screenshot'],
    ])

    const references = await Promise.all([1, 2, 3, 4].map((id) => fetchExpenseDetail(app, id)))
    expect(references.map((expense) => expense?.upiReference)).toEqual(['041234567890', null, '412345678902', null])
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
        { merchantId: 2, namesakeIds: [2], categoryId: 2, isAnyAmount: false },
        null,
        null,
        { merchantId: 1, namesakeIds: [1], categoryId: 1, isAnyAmount: true },
      ])
      expect(await fetchExpensesByMonth(app, now.getFullYear(), now.getMonth())).toEqual([])
    }
  )
})

describe('recent-category seed, read by the app', () => {
  it.each(DAYS.map((day) => [day.toString(), day] as const))(
    'makes Rose sure of a new amount at the bakery by its recent expenses, and not of ₹450, on %s',
    async (_, now) => {
      const app = asAppDb(build(recentCategory, now))
      const file = path.join(__dirname, '../../.maestro/sms/recent-category.json')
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
        { amount: 450, merchantRaw: 'DEMO BAKERY' },
        { amount: 230, merchantRaw: 'DEMO BAKERY' },
      ])
      expect((await findSureSpends(app, spends, undefined, now)).map(({ sure }) => sure)).toEqual([
        null,
        { merchantId: 1, namesakeIds: [1], categoryId: 1, isAnyAmount: true },
      ])
    }
  )
})

describe('merchant-beside-date seed, read by the app', () => {
  it('reads the merchant beside another date in its messages, and is sure of the food only (#275)', async () => {
    const now = MID_MONTH
    const app = asAppDb(build(merchantBesideDate, now))
    const file = path.join(__dirname, '../../.maestro/sms/merchant-beside-date.json')
    const messages = JSON.parse(fs.readFileSync(file, 'utf8')) as TestSms[]
    const sms = messages.map(({ sender, body }, index) => ({
      id: String(index),
      body: fillIn(body, now.getTime()),
      address: sender,
      date: now.getTime() + index,
      read: true,
      type: 1,
    }))
    const { active } = await getPatterns()
    const { extracted } = triageSms(sms, { activeCandidates: toMatchCandidates(active), rejectedCandidates: [] })
    const spends = extracted.map(({ amount, merchantRaw = '' }) => ({ amount, merchantRaw }))

    expect(spends).toEqual([
      { amount: 141, merchantRaw: 'has been reversed DEMO TIFFIN' },
      { amount: 140, merchantRaw: 'DEMO TIFFIN' },
    ])
    expect((await findSureSpends(app, spends)).map(({ sure }) => sure)).toEqual([
      null,
      { merchantId: 1, namesakeIds: [1], categoryId: 1, isAnyAmount: true },
    ])
  })
})

describe('alike-formats seed, read by the app', () => {
  it('reads each wording with the format that can read it, though the other is more alike, and is sure of both (#276)', async () => {
    const now = MID_MONTH
    const app = asAppDb(build(alikeFormats, now))
    const file = path.join(__dirname, '../../.maestro/sms/alike-formats.json')
    const messages = JSON.parse(fs.readFileSync(file, 'utf8')) as TestSms[]
    const sms = messages.map(({ sender, body }, index) => ({
      id: String(index),
      body: fillIn(body, now.getTime()),
      address: sender,
      date: now.getTime() + index,
      read: true,
      type: 1,
    }))
    const { active } = await getPatterns()
    const candidates = toMatchCandidates(active)
    const { extracted } = triageSms(sms, { activeCandidates: candidates, rejectedCandidates: [] })

    // The "spent using" message is more alike to the "spent on" format, which can't read it.
    expect(matchPattern(normalizeSMSTemplate(sms[1].body), candidates)?.value.id).toBe(1)
    expect(extracted.map(({ patternId, amount, merchantRaw }) => ({ patternId, amount, merchantRaw }))).toEqual([
      { patternId: 1, amount: 140, merchantRaw: 'DEMO TIFFIN' },
      { patternId: 2, amount: 350, merchantRaw: 'DEMO BOOKS' },
    ])
    const spends = extracted.map(({ amount, merchantRaw = '' }) => ({ amount, merchantRaw }))
    expect((await findSureSpends(app, spends)).map(({ sure }) => sure)).toEqual([
      { merchantId: 1, namesakeIds: [1], categoryId: 1, isAnyAmount: true },
      { merchantId: 2, namesakeIds: [2], categoryId: 2, isAnyAmount: true },
    ])
  })
})

describe('old-drafts seed, read by the app', () => {
  it('links each message to the format of its wording, and the draft is drafted again with a place (#277)', async () => {
    const now = MID_MONTH
    asAppDb(build(oldDrafts, now))
    const file = path.join(__dirname, '../../.maestro/sms/old-drafts.json')
    const messages = JSON.parse(fs.readFileSync(file, 'utf8')) as TestSms[]
    const { active, rejected } = await getPatterns()
    const context = { activeCandidates: toMatchCandidates(active), rejectedCandidates: toMatchCandidates(rejected) }
    const linked = messages.map(({ body }) => {
      const match = findFormat(formatQueryOf(body), context)
      return match?.value.id
    })

    expect(linked).toEqual([1, 1, 2, 2, 3, 3])
    const draft = redraftPattern(
      messages.slice(0, 2).map(({ sender, body }, index) => ({
        sms: { id: String(index + 1), body, address: sender, date: now.getTime() + index, read: true, type: 1 },
        normalized: normalizeSMSTemplate(body),
        type: 'debit' as const,
      }))
    )
    expect(draft?.template).toContain('towards <MERCHANT>.')
    expect(draft?.transactions.map(({ merchantRaw }) => merchantRaw)).toEqual(['DEMO CAFE', 'KAVERI STORES'])
  })
})

describe('ignored-format seed, read by the app', () => {
  it('holds back the transfer of the ignored format only: the alike payment is read, the alike NEFT spend waits (#279)', async () => {
    const now = MID_MONTH
    const app = asAppDb(build(ignoredFormat, now))
    const file = path.join(__dirname, '../../.maestro/sms/ignored-format.json')
    const messages = JSON.parse(fs.readFileSync(file, 'utf8')) as TestSms[]
    const sms = messages.map(({ sender, body }, index) => ({
      id: String(index),
      body: fillIn(body, now.getTime()),
      address: sender,
      date: now.getTime() + index,
      read: true,
      type: 1,
    }))
    const { active, rejected } = await getPatterns()
    const context = { activeCandidates: toMatchCandidates(active), rejectedCandidates: toMatchCandidates(rejected) }

    // Before #279 the ignored format held back all three: each is alike enough to it.
    for (const message of sms) {
      expect(matchPattern(normalizeSMSTemplate(message.body), context.rejectedCandidates)?.value.id).toBe(2)
    }
    const { extracted, candidates, heldBack } = triageSms(sms, context)
    expect(heldBack.map(({ id }) => id)).toEqual(['0'])
    expect(candidates.map(({ sms: { id } }) => id)).toEqual(['1'])
    expect(extracted.map(({ patternId, amount, merchantRaw }) => ({ patternId, amount, merchantRaw }))).toEqual([
      { patternId: 1, amount: 140, merchantRaw: 'DEMO TIFFIN' },
    ])
    const [sure] = await findSureSpends(app, [{ amount: 140, merchantRaw: 'DEMO TIFFIN' }])
    expect(sure.sure).toMatchObject({ merchantId: 1, categoryId: 1 })
  })
})

describe('review seed, read by the app', () => {
  const NOW = new Date(2026, 11, 27, 12)
  /** The spends of a message set, newest first, as triage reads them with the seed's format. */
  async function spendsOf(name: string) {
    const file = path.join(__dirname, `../../.maestro/sms/${name}.json`)
    const messages = JSON.parse(fs.readFileSync(file, 'utf8')) as TestSms[]
    const sms = messages.map(({ sender, body }, index) => ({
      id: String(index),
      body: fillIn(body, NOW.getTime()),
      address: sender,
      date: NOW.getTime() + index,
      read: true,
      type: 1,
    }))
    const { active } = await getPatterns()
    const { extracted, candidates } = triageSms(sms, {
      activeCandidates: toMatchCandidates(active),
      rejectedCandidates: [],
    })
    return {
      read: extracted.map(({ amount, merchantRaw = '' }) => [
        amount,
        merchantRaw.replace(/^[A-Z]{4}(?=[A-Z]{4,}$)/, ''),
      ]),
      unread: candidates.map(({ sms: { body } }) => SMSDataExtractor.extract(body, 'expense')),
      names: extracted.map(({ merchantRaw = '' }) => merchantRaw),
    }
  }

  it('reads what sms-more-spends.yaml counts on: the reversed payment is not read by the format', async () => {
    asAppDb(build(review, NOW))
    const { read, unread } = await spendsOf('more-spends')
    expect(read.toReversed()).toEqual([
      ...[1, 2, 3, 4, 5].map(() => [799, 'WALLET']),
      [512, 'WALLET'],
      [130, 'THALI'],
      [120, 'THALI'],
      [110, 'THALI'],
      [75, 'STATIONERY MART'],
      [140, 'THALI'],
      [150, 'THALI'],
      [140, 'THALI'],
      // By a format that is still to review: only that keeps it out.
      [170, 'THALI'],
    ])
    expect(unread.map(({ amount, merchant }) => [amount?.value, merchant?.trim().slice(4)])).toEqual([[160, 'THALI']])
  })

  it.each(['recorded-already', 'skipped-spends', 'more-spends'])(
    'asks about no merchant of %s but the one that is meant to look like Stationery',
    async (name) => {
      const app = asAppDb(build(review, NOW))
      const { names } = await spendsOf(name)
      expect(names.length).toBeGreaterThan(4)
      for (const merchant of new Set(names)) {
        await app.insert(merchants).values({ name: merchant })
      }
      const known = await loadKnownMerchants(app)
      for (const merchant of names) {
        const asked = merchant === 'STATIONERY MART' ? ['Stationery'] : []
        expect(known.suggest(merchantLookupKey(merchant)!).map((other) => other.name)).toEqual(asked)
      }
    }
  )

  it('has each spend of recorded-already meet its own expense', async () => {
    asAppDb(build(review, NOW))
    const { read, unread } = await spendsOf('recorded-already')
    expect(read.toReversed()).toEqual([
      [201, 'SUNRISE DAIRY'],
      [202, 'DEMO CANTEEN'],
      [203, 'DEMO GYM'],
      [204, 'DEMO CINEMA'],
      [208, 'DEMO DINER'],
      [205, 'CORNER SHOP'],
    ])
    expect(unread.map(({ amount, merchant }) => [amount?.value, merchant?.trim()]).reverse()).toEqual([
      [206, 'DEMO PRESS'],
      [206, 'DEMO PRESS'],
      [207, undefined],
      [207, undefined],
      [206, 'DEMO PRESS'],
    ])
  })

  it('reads the long messages without a format, for sms-review-large-text.yaml', async () => {
    asAppDb(build(standard, NOW))
    const { read, unread } = await spendsOf('long-messages')
    expect(read).toEqual([])
    expect(unread.map(({ amount, merchant }) => [amount?.value, merchant?.trim()])).toEqual([
      [732, expect.stringMatching(/^[A-Z]{4}TAILOR$/)],
      [731, expect.stringMatching(/^[A-Z]{4}LAUNDRY$/)],
    ])
  })
})

describe('stopped-format seed, read by the app (#283)', () => {
  it('links the new words to the format in use, which reads none of them, and Approve of them as Rose reads them mends it', async () => {
    const now = MID_MONTH
    asAppDb(build(stoppedFormat, now))
    const file = path.join(__dirname, '../../.maestro/sms/stopped-format.json')
    const bodies = (JSON.parse(fs.readFileSync(file, 'utf8')) as TestSms[]).map(({ body }) =>
      fillIn(body, now.getTime())
    )
    const { active, rejected } = await getPatterns()
    const context = { activeCandidates: toMatchCandidates(active), rejectedCandidates: toMatchCandidates(rejected) }

    const matches = bodies.map((body) => findFormat(formatQueryOf(body), context))
    expect(matches.map((match) => [match?.value.id, match?.reading])).toEqual([
      [1, null],
      [1, null],
      [1, null],
    ])
    expect(hasStoppedReading([...bodies].reverse(), context)).toBe(true)

    // Redo tags what Rose's first reading finds: the right amount and merchant, so Approve needs no tap.
    const tagged = bodies.map((body) => {
      const fields = SMSDataExtractor.extract(body, 'expense')
      return { body, amount: fields.amount?.value ?? 0, merchant: fields.merchant }
    })
    expect(tagged.map(({ amount, merchant }) => [amount, merchant])).toEqual([
      [75, 'DEMO TEA'],
      [120, 'DEMO BOOKS'],
      [64, 'DEMO GROCER'],
    ])
    const built = mostRight(candidateTemplates(tagged))!
    expect(built.accuracy).toBe(1)
    const mended = toMatchCandidates(active.map((format) => ({ ...format, extractionPattern: built.template })))
    expect(hasStoppedReading(bodies, { activeCandidates: mended, rejectedCandidates: [] })).toBe(false)
  })
})

describe('approves-itself messages, drafted by a scan (#282)', () => {
  it('make one format of spends with a place for the merchant, which reads each payment right', () => {
    const now = MID_MONTH
    const file = path.join(__dirname, '../../.maestro/sms/approves-itself.json')
    const bodies = (JSON.parse(fs.readFileSync(file, 'utf8')) as TestSms[]).map(({ body }) =>
      fillIn(body, now.getTime())
    )
    const drafts = draftPatterns(
      bodies.map((body, index) => ({
        sms: { id: String(index + 1), body, address: 'AD-ROSEBK-S', date: now.getTime() + index, read: true, type: 1 },
        normalized: normalizeSMSTemplate(body),
        type: 'debit' as const,
      }))
    )

    expect(drafts).toHaveLength(1)
    const [{ template }] = drafts
    expect(template).toContain('<MERCHANT>')
    const grocer = bodies.slice(1).map((body) => {
      const read = extractWithTemplate(template, body)!
      return { body, amount: read.amount!, merchant: { name: read.merchantRaw!, aliasKeys: [] } }
    })
    expect(grocer.map(({ amount }) => amount)).toEqual([64, 72, 120, 130, 140])
    expect(grocer.every(({ merchant }) => merchant.name.endsWith('GROCER'))).toBe(true)
    expect(approvesItself(template, grocer.slice(0, 2))).toBe(false)
    expect(approvesItself(template, grocer.slice(0, 3))).toBe(true)
  })

  it('keep a format of their own among the messages of every other set in the inbox, and it approves itself', () => {
    const now = MID_MONTH
    const dir = path.join(__dirname, '../../.maestro/sms')
    const all = fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .flatMap((name) =>
        (JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) as TestSms[]).map(({ body }) => ({
          name,
          body: fillIn(body, now.getTime()),
        }))
      )
    const candidates = all.flatMap(({ body }, index) => {
      const type = isTransactionCandidate(body)
      return type
        ? [
            {
              sms: { id: String(index + 1), body, address: 'AD-ROSEBK-S', date: index, read: true, type: 1 },
              normalized: normalizeSMSTemplate(body),
              type,
            },
          ]
        : []
    })
    const drafts = draftPatterns(candidates)
    const own = all.flatMap((each, index) =>
      each.name === 'approves-itself.json' && !each.body.includes('STATIONERY') ? [index + 1] : []
    )
    const draft = drafts.find(({ transactions }) => transactions.some(({ smsId }) => own.includes(smsId)))!
    const grocer = own.map((id) => {
      const body = all[id - 1].body
      const read = extractWithTemplate(draft.template, body)
      return { body, amount: read?.amount ?? 0, merchant: { name: read?.merchantRaw ?? '', aliasKeys: [] } }
    })
    expect(grocer.map(({ amount }) => amount)).toEqual([64, 72, 120, 130, 140])
    expect(approvesItself(draft.template, grocer.slice(2))).toBe(true)
  })
})
