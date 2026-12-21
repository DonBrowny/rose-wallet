import { categories, merchants, TRANSACTION_TYPE, transactions } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import type { ParsedStatementRow } from '@/utils/statement/types'
import { eq } from 'drizzle-orm'
import { planStatementImport, type StatementImportInput } from './import-statement'
import { carryReviewAnswers, getReviewPairs } from './review-pairs'

// Synthetic statements only: names and amounts are made up.
function statement(rows: Omit<ParsedStatementRow, 'rowIndex' | 'type' | 'ref'>[]): StatementImportInput {
  return {
    template: { id: 'example-bank', name: 'Example Bank', bank: 'Example Bank' },
    fileName: 'statement.xls',
    rows: rows.map((r, index) => ({ ...r, type: 'debit', ref: '', rowIndex: index + 10 })),
    meta: { accountNumber: '4321' },
  }
}

const CITY_BOOKS = { date: '2026-03-20', amount: 2000, narration: 'POS 1234XXXXXX5678 CITY BOOKS' }
const RIVER_CAFE = { date: '2026-03-21', amount: 350, narration: 'POS 1234XXXXXX5678 RIVER CAFE' }
const NEW_ROW = { date: '2026-03-22', amount: 75, narration: 'POS 1234XXXXXX5678 SUNRISE DAIRY' }

describe('review pairs', () => {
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

  /** An SMS transaction with no reference and no account: the statement can only match it weakly. */
  async function addSms(amount: number, day: number, merchantName: string | null): Promise<number> {
    let merchantId: number | null = null
    if (merchantName) {
      const [merchant] = await db.insert(merchants).values({ name: merchantName }).returning()
      merchantId = merchant.id
    }
    const [created] = await db
      .insert(transactions)
      .values({
        amount,
        type: TRANSACTION_TYPE.Debit,
        source: 'sms',
        occurredAt: new Date(2026, 2, day, 9, 30),
        merchantId,
      })
      .returning({ id: transactions.id })
    return created.id
  }

  it.each(['Books', null])(
    'calls an expense typed in without a name by its category (%s), or Unknown',
    async (name) => {
      const id = await addSms(2000, 20, null)
      const [category] = name ? await db.insert(categories).values({ name }).returning() : []
      await db
        .update(transactions)
        .set({ source: 'manual', categoryId: category?.id ?? null })
        .where(eq(transactions.id, id))

      const plan = await planStatementImport(db, statement([CITY_BOOKS]))
      const [pair] = await getReviewPairs(db, plan)

      expect(pair.existing).toMatchObject({ source: 'manual', merchant: name ?? 'Unknown' })
    }
  )

  it('shows both sides of each match to review, and only those', async () => {
    const otherShop = await addSms(2000, 20, 'Other Shop')
    const noMerchant = await addSms(350, 21, null)

    const plan = await planStatementImport(db, statement([CITY_BOOKS, NEW_ROW, RIVER_CAFE]))
    const pairs = await getReviewPairs(db, plan)

    expect(pairs).toEqual([
      {
        position: 0,
        existingId: otherShop,
        statement: {
          occurredAt: new Date(2026, 2, 20, 12),
          amount: 2000,
          type: 'debit',
          merchant: 'City Books',
          source: 'statement',
          narration: CITY_BOOKS.narration,
        },
        existing: {
          occurredAt: new Date(2026, 2, 20, 9, 30),
          amount: 2000,
          type: 'debit',
          merchant: 'Other Shop',
          source: 'sms',
        },
      },
      expect.objectContaining({
        position: 2,
        existingId: noMerchant,
        existing: expect.objectContaining({ merchant: null }),
      }),
    ])
  })

  it('returns nothing when no match needs review', async () => {
    const plan = await planStatementImport(db, statement([NEW_ROW]))

    expect(await getReviewPairs(db, plan)).toEqual([])
  })

  describe('carryReviewAnswers', () => {
    it('keeps answers for pairs that did not change and drops the others', async () => {
      await addSms(2000, 20, 'Other Shop')
      const cafe = await addSms(350, 21, null)
      const input = statement([CITY_BOOKS, RIVER_CAFE])
      const before = await planStatementImport(db, input)

      // The café SMS gets its merchant meanwhile: that match is no longer asked about
      const [riverCafe] = await db.insert(merchants).values({ name: 'River Cafe' }).returning()
      await db.update(transactions).set({ merchantId: riverCafe.id }).where(eq(transactions.id, cafe))
      const after = await planStatementImport(db, input)

      expect(carryReviewAnswers(before, [0, 1], after)).toEqual([0])
    })

    it('drops an answer when the row now matches another transaction', async () => {
      const first = await addSms(2000, 20, 'Other Shop')
      const input = statement([CITY_BOOKS])
      const before = await planStatementImport(db, input)

      await db.delete(transactions).where(eq(transactions.id, first))
      await addSms(2000, 20, 'Third Shop')
      const after = await planStatementImport(db, input)

      expect(after.rows[0]).toMatchObject({ kind: 'duplicate', needsReview: true })
      expect(carryReviewAnswers(before, [0], after)).toEqual([])
    })
  })
})
