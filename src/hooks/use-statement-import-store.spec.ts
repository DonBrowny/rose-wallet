import { merchants, statementImports, statementTemplates, TRANSACTION_TYPE, transactions } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import {
  FIXTURE_PASSWORD,
  FIXTURE_TEMPLATE,
  fixtureTextRows,
} from '@/utils/statement-file/fixtures/statement-sheet-fixture'
import * as fs from 'fs'
import * as path from 'path'
import { useStatementImportStore } from './use-statement-import-store'

// Synthetic statements only (see statement-sheet-fixture.ts).

let mockDb: LocalSqliteDb['db'] | null = null
const mockPick = jest.fn()
const mockRead = jest.fn()

jest.mock('@/services/database/db', () => ({ getDrizzleDb: () => mockDb }))
jest.mock('@/services/statement-import/pick-statement-file', () => ({
  pickStatementFile: (...args: unknown[]) => mockPick(...args),
  readStatementFile: (...args: unknown[]) => mockRead(...args),
}))
jest.mock('@/utils/statement-file/quick-statement-crypto', () => ({
  quickStatementCrypto: jest.requireActual('@/utils/statement-file/node-statement-crypto').nodeStatementCrypto,
}))
jest.mock('@/utils/crypto/secure-text', () => ({
  encryptText: (plain: string) => `enc:${plain}`,
  decryptText: (text: string) => text.replace(/^enc:/, ''),
}))

const ENCRYPTED = new Uint8Array(
  fs.readFileSync(path.join(__dirname, '../utils/statement-file/fixtures/agile-encrypted.xlsx'))
)
const CSV = new TextEncoder().encode(
  fixtureTextRows()
    .map((row) => row.map((cell) => (cell.includes(',') ? `"${cell}"` : cell)).join(','))
    .join('\n')
)

function store() {
  return useStatementImportStore.getState()
}

function pickReturns(bytes: Uint8Array, name = 'statement.csv') {
  mockPick.mockResolvedValueOnce({ kind: 'picked', file: { uri: `content://files/${name}`, name } })
  mockRead.mockResolvedValueOnce(bytes)
}

describe('useStatementImportStore', () => {
  let dbFile: string
  let local: LocalSqliteDb

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
    mockDb = local.db
    // The fixture's layout is not a default template: store it as a user template
    await local.db.insert(statementTemplates).values({
      name: FIXTURE_TEMPLATE.name,
      bank: FIXTURE_TEMPLATE.bank,
      definition: JSON.stringify(FIXTURE_TEMPLATE),
    })
    store().reset()
    mockPick.mockReset()
    mockRead.mockReset()
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  /** An SMS for the café payment with no reference or merchant: only a weak match, so it is asked about. */
  async function addCafeSms(): Promise<number> {
    const [row] = await local.db
      .insert(transactions)
      .values({ amount: 450.5, type: TRANSACTION_TYPE.Debit, source: 'sms', occurredAt: new Date(2026, 2, 5, 9, 30) })
      .returning({ id: transactions.id })
    return row.id
  }

  it('imports a statement from pick to done', async () => {
    pickReturns(CSV)

    await store().pickFile()
    expect(mockPick).toHaveBeenCalledWith({})
    expect(store().step).toEqual({ kind: 'summary', changed: false })
    expect(store().plan?.summary).toMatchObject({ rowCount: 5, inserts: 5, toReview: 0 })
    expect(store().plan?.account).toBe('4321')

    expect(await store().continueFromSummary()).toBe('committed')
    expect(store().report).toMatchObject({ inserted: 5 })
    expect(store().step).toEqual({ kind: 'merchants' })
    expect(store().merchants.length).toBeGreaterThan(0)

    // Narrations are stored encrypted
    const stored = await local.db.select({ description: transactions.description }).from(transactions)
    expect(stored.every((row) => row.description?.startsWith('enc:'))).toBe(true)

    await store().categorize(0, 'Groceries')
    expect(store().merchants[0].categoryName).toBe('Groceries')

    store().finishMerchantReview()
    expect(store().step).toEqual({ kind: 'done' })
  })

  it('reports nothing new when the same file is imported again', async () => {
    pickReturns(CSV)
    await store().pickFile()
    await store().continueFromSummary()

    pickReturns(CSV)
    await store().pickFile()

    expect(store().plan?.summary).toMatchObject({ inserts: 0, toReview: 0 })
    expect(await store().continueFromSummary()).toBe('committed')
    expect(store().report?.inserted).toBe(0)
    expect(store().step).toEqual({ kind: 'done' })
  })

  it('asks for the password, says when it is wrong, and continues with the right one', async () => {
    pickReturns(ENCRYPTED, 'statement.xlsx')

    await store().pickFile()
    expect(store().step).toEqual({ kind: 'password', wrongPassword: false })

    await store().submitPassword('nope')
    expect(store().step).toEqual({ kind: 'password', wrongPassword: true })

    await store().submitPassword(FIXTURE_PASSWORD)
    expect(store().step).toEqual({ kind: 'summary', changed: false })
    expect(mockRead).toHaveBeenCalledTimes(1)
  })

  it('asks which template to use when several match', async () => {
    await local.db.insert(statementTemplates).values({
      name: 'Fixture copy',
      bank: null,
      definition: JSON.stringify(FIXTURE_TEMPLATE),
    })
    pickReturns(CSV)

    await store().pickFile()
    const step = store().step
    expect(step).toEqual({
      kind: 'choose-template',
      templates: [
        { id: '1', name: 'Fixture Bank', bank: 'Fixture Bank' },
        { id: '2', name: 'Fixture copy', bank: 'Fixture Bank' },
      ],
    })

    await store().chooseTemplate('2')
    expect(store().step).toEqual({ kind: 'summary', changed: false })
    expect(store().plan?.input.template.id).toBe('2')
  })

  it('stops when no template matches', async () => {
    await local.db.delete(statementTemplates)
    pickReturns(CSV)

    await store().pickFile()

    expect(store().step).toEqual({ kind: 'no-template' })
  })

  it('stays on the start step when picking is cancelled or the file is not a statement', async () => {
    mockPick.mockResolvedValueOnce({ kind: 'cancelled' })
    await store().pickFile()
    expect(store().step).toEqual({ kind: 'pick', notice: null })

    mockPick.mockResolvedValueOnce({ kind: 'not-a-statement', name: 'notes.pdf' })
    await store().pickFile({ anyType: true })
    expect(mockPick).toHaveBeenLastCalledWith({ anyType: true })
    expect(store().step).toEqual({ kind: 'pick', notice: 'notes.pdf is not an Excel or CSV file.' })
    expect(mockRead).not.toHaveBeenCalled()
  })

  it('says so when the file cannot be read', async () => {
    pickReturns(new Uint8Array())

    await store().pickFile()

    expect(store().step).toEqual({ kind: 'pick', notice: 'This file could not be read as a bank statement.' })
  })

  it('shows an error step when something fails', async () => {
    mockPick.mockResolvedValueOnce({ kind: 'picked', file: { uri: 'content://x', name: 'x.csv' } })
    mockRead.mockRejectedValueOnce(new Error('Permission denied'))

    await store().pickFile()

    expect(store().step).toEqual({ kind: 'error', message: 'Permission denied' })
  })

  it('reviews possible duplicates and inserts the ones marked different', async () => {
    const cafe = await addCafeSms()
    pickReturns(CSV)
    await store().pickFile()

    expect(store().reviewPairs).toEqual([expect.objectContaining({ position: 1, existingId: cafe })])
    expect(await store().continueFromSummary()).toBe('review')
    expect(store().step).toEqual({ kind: 'review', changed: false })

    store().setSeparate(1, true)
    store().setSeparate(1, true)
    expect(store().separate).toEqual([1])

    expect(await store().commit()).toBe('committed')
    expect(store().report).toMatchObject({ inserted: 5, separated: 1 })
  })

  it('links a reviewed pair by default', async () => {
    await addCafeSms()
    pickReturns(CSV)
    await store().pickFile()
    await store().continueFromSummary()
    store().setSeparate(1, true)
    store().setSeparate(1, false)

    await store().commit()

    expect(store().report).toMatchObject({ inserted: 4, separated: 0 })
  })

  it('plans again when the ledger changed, keeping the answers that still apply', async () => {
    await addCafeSms()
    pickReturns(CSV)
    await store().pickFile()
    await store().continueFromSummary()
    store().setSeparate(1, true)

    // An SMS for the dairy payment is saved meanwhile
    const [dairy] = await local.db.insert(merchants).values({ name: 'Other Dairy' }).returning()
    await local.db.insert(transactions).values({
      amount: 120,
      type: TRANSACTION_TYPE.Debit,
      source: 'sms',
      occurredAt: new Date(2026, 2, 2, 8),
      merchantId: dairy.id,
    })

    expect(await store().commit()).toBe('stale')
    expect(store().step).toEqual({ kind: 'review', changed: true })
    expect(store().reviewPairs.map((pair) => pair.position)).toEqual([0, 1])
    expect(store().separate).toEqual([1])
    expect(await local.db.select().from(statementImports)).toHaveLength(0)

    expect(await store().commit()).toBe('committed')
    expect(store().report).toMatchObject({ inserted: 4, separated: 1 })
  })

  it('updates every item that ends up as the same merchant', async () => {
    pickReturns(CSV)
    await store().pickFile()
    await store().continueFromSummary()
    const [first, second] = store().merchants
    if (!first || !second) throw new Error('expected two merchants')

    await store().merge(1, { merchantId: first.merchantId, name: first.name })
    expect(store().merchants[1]).toMatchObject({
      merchantId: first.merchantId,
      name: first.name,
      importedName: second.name,
      mergedInto: first.name,
      suggestions: [],
    })

    await store().categorize(0, 'Food')
    expect(store().merchants[1].categoryName).toBe('Food')

    await store().rename(1, 'Renamed')
    expect(store().merchants[0].name).toBe('Renamed')
    expect(store().merchants[1]).toMatchObject({ name: 'Renamed', importedName: second.name })
  })

  it('starts over on reset', async () => {
    pickReturns(CSV)
    await store().pickFile()

    store().reset()

    expect(store()).toMatchObject({ step: { kind: 'pick', notice: null }, plan: null, file: null, separate: [] })
  })
})
