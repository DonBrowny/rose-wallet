import { categories, merchants, smsMessages, transactions } from '@/db/schema'
import { SAME_AS_TYPED } from '@/gallery/sample-same-expense'
import { saveSmsAnswered } from '@/test-utils/save-answered'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { SmsSaveMatch } from '@/services/transaction-ingest/save-sms-transaction'
import { eq } from 'drizzle-orm'
import { sameExpenseLine, sameExpenseWithScreenshotLine } from './same-expense-line'

let dbFile: string
let local: LocalSqliteDb

beforeEach(async () => {
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  await local.db.insert(categories).values([{ name: 'Food' }, { name: 'Bills' }])
  await local.db.insert(merchants).values({ name: 'Chai with Ravi' })
})

afterEach(() => {
  local.client.close()
  removeDbFile(dbFile)
})

const DAY = new Date(2026, 2, 3, 17, 42)
const cases = [1, null].flatMap((merchantId) =>
  [1, null].flatMap((categoryId) =>
    ['SUNRISE DAIRY', 'Unknown'].flatMap((shown) =>
      [true, false].map((isPicked) => ({ merchantId, categoryId, shown, isPicked }))
    )
  )
)

// The sentence is about what gets saved, so it is compared with what is.
it.each(cases)(
  'says what then is saved: recorded merchant $merchantId and category $categoryId, SMS from $shown, picked $isPicked',
  async ({ merchantId, categoryId, shown, isPicked }) => {
    const [{ id }] = await local.db
      .insert(transactions)
      .values({ amount: 200, type: 'debit', source: 'manual', occurredAt: DAY, merchantId, categoryId })
      .returning()
    const [{ id: smsId }] = await local.db
      .insert(smsMessages)
      .values({ sender: 'enc', body: 'enc', dateTime: DAY })
      .returning()

    let line = ''
    await saveSmsAnswered(
      local.db,
      {
        smsId,
        occurredAt: DAY,
        sender: 'AD-HDFCBK-S',
        body: 'Rs.200 spent',
        amount: 200,
        type: 'debit',
        merchantName: shown === 'Unknown' ? '' : shown,
        categoryName: 'Bills',
        isCategoryPicked: isPicked,
      },
      {
        confirmSameTransaction: async (match: SmsSaveMatch) => {
          line = sameExpenseLine({
            spend: {
              ...SAME_AS_TYPED.spend,
              merchant: shown,
              category: { ...SAME_AS_TYPED.spend.category, name: 'Bills' },
            },
            isCategoryPicked: isPicked,
            recorded: { ...SAME_AS_TYPED.recorded, merchant: match.merchantName, category: match.categoryName },
          })
          return true
        },
      }
    )

    const [saved] = await local.db
      .select({ merchant: merchants.name, category: categories.name })
      .from(transactions)
      .leftJoin(merchants, eq(merchants.id, transactions.merchantId))
      .leftJoin(categories, eq(categories.id, transactions.categoryId))
      .where(eq(transactions.id, id))
    expect(line).toContain(`under ${saved.category}.`)
    expect(/“(.*)”/.exec(line)?.[1] ?? null).toBe(saved.merchant)
    expect(line.includes('files it')).toBe(saved.category !== (categoryId && 'Food'))
    expect(line.includes('names it')).toBe(saved.merchant !== null && merchantId === null)
  }
)

it('reads as a sentence about the button', () => {
  const { spend, recorded } = SAME_AS_TYPED
  const line = (merchant: string | null, category: string | null, isCategoryPicked = false, shown = spend.merchant) =>
    sameExpenseLine({
      spend: { ...spend, merchant: shown, category: { ...spend.category, name: 'Bills' } },
      isCategoryPicked,
      recorded: { ...recorded, merchant, category },
    })
  expect(line('Chai with Ravi', 'Food')).toBe('Same expense keeps “Chai with Ravi” under Food.')
  expect(line('Chai with Ravi', 'Food', true)).toBe('Same expense keeps “Chai with Ravi” and files it under Bills.')
  expect(line('Chai with Ravi', 'Bills', true)).toBe('Same expense keeps “Chai with Ravi” under Bills.')
  expect(line(null, 'Food')).toBe('Same expense names it “SUNRISE DAIRY” and keeps it under Food.')
  expect(line(null, null)).toBe('Same expense names it “SUNRISE DAIRY” and files it under Bills.')
  expect(line(null, 'Food', false, 'Unknown')).toBe('Same expense keeps it under Food.')
})

it('says that an expense without a category stays that, when the spend has none either', () => {
  const { spend, recorded } = SAME_AS_TYPED
  const uncategorized = { ...spend, category: { ...spend.category, name: 'Uncategorized' } }
  expect(
    sameExpenseLine({ spend: uncategorized, isCategoryPicked: false, recorded: { ...recorded, category: null } })
  ).toBe('Same expense keeps “Chai with Ravi” under Uncategorized.')
})

it('says that the screenshot joins the expense, for a spend read from one', () => {
  expect(sameExpenseWithScreenshotLine(SAME_AS_TYPED)).toBe(
    'Same expense keeps “Chai with Ravi” under Food & dining, and adds the screenshot to it.'
  )
})
