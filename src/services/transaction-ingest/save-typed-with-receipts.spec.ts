import { categories, merchantCategoryGroups, merchants, receipts, transactions, type NewTransaction } from '@/db/schema'
import { deleteTransaction } from '@/services/database/transactions-repository'
import { shrinkImage } from '@/services/image-reader/image-reader'
import { closePdf, drawPage, openPdf } from '@/services/pdf/pdf-pages'
import { deletePlainCopy } from '@/services/receipts/receipt-copies'
import { keepCheckedFile } from '@/services/receipts/receipts'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { phoneFiles, resetPhone } from '@/test-utils/phone-files'
import { takenPhoto, workWithPapers } from '@/test-utils/receipt-papers'
import { sameExpenseLine } from '@/utils/expense/same-expense-line'
import { UNKNOWN_MERCHANT } from '@/utils/expense/expense-title'
import { sealedFilesOnThisComputer } from '@/test-utils/sealed-files'
import { generateSecret, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { eq } from 'drizzle-orm'
import type { TypedExpense } from './save-typed-expense'
import { saveTypedWithReceipts, type RecordedMatch, type TypedSaveOutcome } from './save-typed-with-receipts'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))
jest.mock('expo-file-system', () => jest.requireActual('@/test-utils/phone-files').expoFileSystem)
jest.mock('@/services/image-reader/image-reader')
jest.mock('@/services/pdf/pdf-pages')
jest.mock('@/services/receipts/rose-sealed-files')

const NOW = new Date(2026, 11, 12, 18, 42)
const [FOOD, SHOPPING] = [1, 2]
const [KAVERI, SHARED_UNKNOWN] = [1, 2]
const TYPED: TypedExpense = {
  amount: 5539,
  categoryId: SHOPPING,
  isCategoryPicked: false,
  name: 'Mixer grinder',
  occurredAt: NOW,
}

let dbFile: string
let local: LocalSqliteDb

beforeEach(async () => {
  resetPhone()
  setEncryptionSecret(generateSecret())
  workWithPapers({ shrinkImage, openPdf, drawPage, closePdf })
  dbFile = tempDbPath()
  local = await openLocalSqliteDb(dbFile)
  await local.db.insert(categories).values([
    { id: FOOD, name: 'Food' },
    { id: SHOPPING, name: 'Shopping' },
  ])
  await local.db.insert(merchants).values([
    { id: KAVERI, name: 'Kaveri Electronics' },
    { id: SHARED_UNKNOWN, name: UNKNOWN_MERCHANT },
  ])
})

afterEach(() => {
  local.client.close()
  removeDbFile(dbFile)
})

/** The payment, as the bank's message brought it. */
const record = (row: Partial<NewTransaction> = {}) =>
  local.db.insert(transactions).values({
    id: 1,
    amount: 5539,
    type: 'debit',
    source: 'sms',
    merchantId: KAVERI,
    categoryId: FOOD,
    occurredAt: new Date(2026, 11, 12, 16, 5),
    ...row,
  })
const papers = (count: number) => Array.from({ length: count }, () => ({ checked: takenPhoto() }))
/** The plain copies, which are the form's. */
const copies = () => phoneFiles().filter((file) => file.startsWith('no_backup/receipt-copies/')).length
const files = () => phoneFiles().filter((file) => file.startsWith('no_backup/receipts/')).length
const expenses = () => local.db.select().from(transactions).orderBy(transactions.id)
const owners = async () => (await local.db.select().from(receipts)).map(({ transactionId }) => transactionId)

function asked(outcome: TypedSaveOutcome): RecordedMatch {
  if (outcome.status !== 'ask') throw new Error(`It did not ask: ${outcome.status}`)
  return outcome.recorded
}

/** Saves it, and answers the question. */
async function saveAnswered(count: number, isSame: boolean, typed: Partial<TypedExpense> = {}) {
  const expense = { ...TYPED, ...typed }
  const stored = papers(count)
  const recorded = asked(await saveTypedWithReceipts(local.db, expense, stored))
  return saveTypedWithReceipts(local.db, expense, stored, { answer: { recorded, isSame } })
}

it('is saved with its receipts when nothing may be the same', async () => {
  await record({ amount: 5540 })
  expect(await saveTypedWithReceipts(local.db, TYPED, papers(2))).toEqual({
    status: 'saved',
    id: 2,
    savedAs: null,
    refused: [],
  })
  expect(await owners()).toEqual([2, 2])
  expect(files()).toBe(4)
})

it('has five at most: the files of a sixth go, and it says so', async () => {
  expect(await saveTypedWithReceipts(local.db, TYPED, papers(6))).toMatchObject({
    status: 'saved',
    refused: [{ status: 'refused', reason: 'no-room' }],
  })
  expect(await owners()).toHaveLength(5)
  expect(files()).toBe(10)
})

it('takes the answer also when no receipt is left', async () => {
  await record()
  const recorded = asked(await saveTypedWithReceipts(local.db, TYPED, papers(1)))
  const answered = await saveTypedWithReceipts(local.db, TYPED, [], { answer: { recorded, isSame: true } })
  expect(answered).toMatchObject({ status: 'joined', kept: 0 })
  expect(await expenses()).toHaveLength(1)
})

it('asks, writes nothing, encrypts nothing, and leaves the plain copies', async () => {
  await record()
  await keepCheckedFile(local.db, 1, takenPhoto())
  const outcome = await saveTypedWithReceipts(local.db, TYPED, papers(2))
  expect(asked(outcome)).toMatchObject({
    id: 1,
    merchantName: 'Kaveri Electronics',
    category: { name: 'Food' },
    source: 'sms',
    isDeleted: false,
    receiptCount: 1,
  })
  expect(outcome).toMatchObject({ typedAs: 'Mixer grinder' })
  expect(await expenses()).toHaveLength(1)
  expect(await owners()).toEqual([1])
  expect(files()).toBe(2)
  expect(copies()).toBe(2)
})

it('names the merchant that Rose knows by the typed name', async () => {
  await record()
  const outcome = await saveTypedWithReceipts(local.db, { ...TYPED, name: ' kaveri electronics' }, papers(1))
  // Also with the same merchant: two papers of one day can be two purchases.
  expect(outcome).toMatchObject({ status: 'ask', typedAs: 'Kaveri Electronics' })
})

it('Add as new saves a second expense with them', async () => {
  await record()
  expect(await saveAnswered(2, false)).toMatchObject({ status: 'saved', id: 2 })
  expect(await expenses()).toHaveLength(2)
  expect(await owners()).toEqual([2, 2])
})

describe('Same expense', () => {
  it('adds them after its own, and nothing else changes', async () => {
    await record()
    await keepCheckedFile(local.db, 1, takenPhoto())
    const [before] = await expenses()
    expect(await saveAnswered(2, true)).toEqual({
      status: 'joined',
      id: 1,
      kept: 2,
      refused: [],
      title: 'Kaveri Electronics',
      amount: 5539,
    })
    expect(await expenses()).toEqual([before])
    expect((await local.db.select().from(receipts)).map(({ position }) => position)).toEqual([1, 2, 3])
    expect(await local.db.select().from(merchants)).toHaveLength(2)
    expect(await local.db.select().from(merchantCategoryGroups)).toEqual([])
  })

  it.each([
    [4, 1],
    [5, 0],
  ])('with %d there already keeps %d of two, and deletes the files of the others', async (own, kept) => {
    await record()
    for (let count = 0; count < own; count++) await keepCheckedFile(local.db, 1, takenPhoto())
    expect(await saveAnswered(2, true)).toMatchObject({ status: 'joined', kept })
    expect(await owners()).toHaveLength(5)
    expect(files()).toBe(10)
  })

  // As commitSmsSave() and the line under the question have it.
  it.each([
    ['a picked category', {}, { isCategoryPicked: true }],
    ['no category yet', { categoryId: null }, {}],
    ['no merchant yet', { merchantId: null }, {}],
    ['the shared Unknown of older versions', { merchantId: SHARED_UNKNOWN }, { isCategoryPicked: true }],
    ['no merchant on either side', { merchantId: null }, { name: ' ', isCategoryPicked: true }],
    ['no category on either side', { categoryId: null }, { categoryId: null }],
    ['a typed name that is a known one', { merchantId: null }, { name: 'KAVERI electronics' }],
  ] as [string, Partial<NewTransaction>, Partial<TypedExpense>][])(
    'does what its line says: %s',
    async (_, row, typed) => {
      await record(row)
      const expense = { ...TYPED, ...typed }
      const stored = papers(1)
      const outcome = await saveTypedWithReceipts(local.db, expense, stored)
      const recorded = asked(outcome)
      const line = sameExpenseLine({
        spend: {
          merchant: (outcome.status === 'ask' && outcome.typedAs) || UNKNOWN_MERCHANT,
          category: { name: expense.categoryId === null ? 'Uncategorized' : 'Shopping' } as never,
        },
        isCategoryPicked: expense.isCategoryPicked,
        recorded: { merchant: recorded.merchantName, category: recorded.category?.name ?? null },
      })
      await saveTypedWithReceipts(local.db, expense, stored, { answer: { recorded, isSame: true } })

      const [now] = await local.db
        .select({ merchant: merchants.name, category: categories.name })
        .from(transactions)
        .leftJoin(merchants, eq(merchants.id, transactions.merchantId))
        .leftJoin(categories, eq(categories.id, transactions.categoryId))
      expect(line).toContain(`under ${now.category ?? 'Uncategorized'}.`)
      if (now.merchant && now.merchant !== UNKNOWN_MERCHANT) expect(line).toContain(`“${now.merchant}”`)
      else expect(line).not.toContain('“')
      expect(await owners()).toEqual([1])
    }
  )

  it('remembers a picked category for the merchant, once', async () => {
    await record()
    await saveAnswered(1, true, { isCategoryPicked: true })
    await saveAnswered(1, true, { isCategoryPicked: true })
    expect(await local.db.select().from(merchantCategoryGroups)).toEqual([
      expect.objectContaining({ merchantId: KAVERI, categoryId: SHOPPING }),
    ])
  })
})

describe('one that the user deleted', () => {
  beforeEach(async () => {
    await record()
    await deleteTransaction(local.db, 1)
  })

  it('stays deleted, with nothing saved and nothing encrypted', async () => {
    expect(await saveAnswered(2, true)).toEqual({ status: 'stays-deleted' })
    expect(files()).toBe(0)
    expect(await owners()).toEqual([])
    expect(await expenses()).toHaveLength(1)
  })

  it('and Add as new saves the typed one', async () => {
    expect(await saveAnswered(1, false)).toMatchObject({ status: 'saved', id: 2 })
    expect(await owners()).toEqual([2])
  })
})

it.each([
  ['got another receipt', async () => void (await keepCheckedFile(local.db, 1, takenPhoto()))],
  ['was deleted', () => deleteTransaction(local.db, 1)],
])('asks again when the recorded one %s before the answer', async (_, change) => {
  await record()
  const stored = papers(1)
  const recorded = asked(await saveTypedWithReceipts(local.db, TYPED, stored))
  await change()
  expect(await saveTypedWithReceipts(local.db, TYPED, stored, { answer: { recorded, isSame: true } })).toMatchObject({
    status: 'ask',
  })
  expect(await expenses()).toHaveLength(1)
})

it('is saved when the one it was the same as is gone for good before the answer', async () => {
  await record()
  const stored = papers(1)
  const recorded = asked(await saveTypedWithReceipts(local.db, TYPED, stored))
  await local.db.delete(transactions)
  expect(await saveTypedWithReceipts(local.db, TYPED, stored, { answer: { recorded, isSame: true } })).toMatchObject({
    status: 'saved',
  })
  expect(files()).toBe(2)
})

describe('encrypting', () => {
  const seal = sealedFilesOnThisComputer.sealFile
  const REFUSED = { status: 'refused' }
  afterEach(() => jest.restoreAllMocks())

  it('that fails for one leaves it out, says why, and the expense is saved with the others', async () => {
    const papersOfThree = papers(3)
    deletePlainCopy(papersOfThree[1].checked.uri)
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await saveTypedWithReceipts(local.db, TYPED, papersOfThree)).toMatchObject({
      status: 'saved',
      refused: [{ ...REFUSED, reason: 'unreadable' }],
    })
    expect(await owners()).toHaveLength(2)
    expect(files()).toBe(4)
  })

  it('that fails for all, as on a full phone, saves the expense alone', async () => {
    jest
      .spyOn(sealedFilesOnThisComputer, 'sealFile')
      .mockRejectedValue(Object.assign(new Error('full'), { code: 'NO_SPACE' }))
    expect(await saveTypedWithReceipts(local.db, TYPED, papers(2))).toMatchObject({
      status: 'saved',
      refused: [
        { ...REFUSED, reason: 'phone-full' },
        { ...REFUSED, reason: 'phone-full' },
      ],
    })
    expect(await expenses()).toHaveLength(1)
    expect(files()).toBe(0)
  })

  it('is told of before it starts, and not when there is nothing to encrypt', async () => {
    const onSealing = jest.fn(() => expect(files()).toBe(0))
    await saveTypedWithReceipts(local.db, TYPED, papers(1), { onSealing })
    expect(onSealing).toHaveBeenCalledTimes(1)
    await record({ id: 9, amount: 7 })
    await saveTypedWithReceipts(local.db, { ...TYPED, amount: 7 }, papers(1), { onSealing })
    await saveTypedWithReceipts(local.db, { ...TYPED, amount: 8 }, [], { onSealing })
    expect(onSealing).toHaveBeenCalledTimes(1)
  })

  it('takes so long that another expense may be it by then: it asks, and nothing encrypted is left', async () => {
    let isFirst = true
    jest.spyOn(sealedFilesOnThisComputer, 'sealFile').mockImplementation(async (...asked) => {
      if (isFirst) await record()
      isFirst = false
      return seal(...asked)
    })
    expect(await saveTypedWithReceipts(local.db, TYPED, papers(1))).toMatchObject({ status: 'ask' })
    expect(await expenses()).toHaveLength(1)
    expect(files()).toBe(0)
    expect(copies()).toBe(1)
  })

  it('and a save that fails after it leave the plain copies, to try again', async () => {
    const waiting = papers(2)
    jest.spyOn(local.db, 'transaction').mockRejectedValueOnce(new Error('disk full'))
    await expect(saveTypedWithReceipts(local.db, TYPED, waiting)).rejects.toThrow('disk full')
    expect(files()).toBe(0)
    expect(copies()).toBe(2)
    expect(await saveTypedWithReceipts(local.db, TYPED, waiting)).toMatchObject({ status: 'saved', refused: [] })
    expect(await owners()).toHaveLength(2)
  })
})
