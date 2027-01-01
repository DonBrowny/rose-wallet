import { merchants, statementImports, statementTemplates, TRANSACTION_TYPE, transactions } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import {
  FIXTURE_PASSWORD,
  FIXTURE_TEMPLATE,
  fixtureTextRows,
} from '@/utils/statement-file/fixtures/statement-sheet-fixture'
import { dryRunTemplate, savableTemplate } from '@/utils/statement-template-builder/dry-run-template'
import type { TemplateBuilderAction } from '@/utils/statement-template-builder/template-builder-state'
import { deleteUserTemplate } from '@/services/statement-import/statement-templates'
import type { StatementTemplate } from '@/utils/statement/types'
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
// Defaults a test adds next to the bundled ones
let mockExtraDefaults: StatementTemplate[] = []
jest.mock('@/utils/statement/default-templates', () => {
  const actual = jest.requireActual('@/utils/statement/default-templates')
  return {
    get defaultTemplates() {
      return [...actual.defaultTemplates, ...mockExtraDefaults]
    },
  }
})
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

/** What the user does on the builder screens, through the store's builder, which starts from the template edited. */
function buildTemplate(base: StatementTemplate | null, ...actions: TemplateBuilderAction[]): StatementTemplate {
  expect(store().builder?.base ?? null).toEqual(base)
  for (const action of actions) store().updateBuilder(action)
  const state = store().builder
  if (!state) throw new Error('expected the builder')
  const template = savableTemplate(state, dryRunTemplate(state))
  if (!template) throw new Error(`expected a template, got ${JSON.stringify(dryRunTemplate(state))}`)
  return template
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
    mockExtraDefaults = []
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
        { id: '1', name: 'Fixture Bank', bank: 'Fixture Bank', origin: 'own' },
        { id: '2', name: 'Fixture copy', bank: 'Fixture Bank', origin: 'own' },
      ],
    })

    await store().chooseTemplate('2')
    expect(store().step).toEqual({ kind: 'summary', changed: false })
    expect(store().plan?.input.template.id).toBe('2')
  })

  it('builds a template when none matches, imports with it, and detects the next file with it', async () => {
    await local.db.delete(statementTemplates)
    pickReturns(CSV)

    await store().pickFile()

    expect(store()).toMatchObject({
      step: { kind: 'build-template' },
      purpose: 'import',
      templateTarget: { base: null, rowId: null },
    })
    const template = buildTemplate(
      null,
      { type: 'choose-header-row', rowIndex: 3 },
      // Every day in the fixture is 12 or less, so the user says how dates are written
      { type: 'choose-date-format', format: 'dd/MM/yyyy' },
      { type: 'edit', field: 'name', value: 'Savings' },
      { type: 'edit', field: 'bank', value: 'Fixture Bank' }
    )
    expect(await store().saveTemplate(template)).toBe('importing')
    expect(store().step).toEqual({ kind: 'summary', changed: false })
    expect(store().sheetRows).toBeNull()
    expect(store().plan?.summary.inserts).toBe(5)
    expect(await store().commit()).toBe('committed')

    const [saved] = await local.db.select().from(statementTemplates)
    expect(saved).toMatchObject({ name: 'Savings', bank: 'Fixture Bank' })
    expect(store().report?.inserted).toBe(5)

    store().reset()
    pickReturns(CSV)
    await store().pickFile()
    expect(store().step).toEqual({ kind: 'summary', changed: false })
    expect(store().plan?.input.template.id).toBe(String(saved.id))
    expect(store().plan?.summary.inserts).toBe(0)
  })

  it('stays at Start when Back is pressed while the template saves', async () => {
    await local.db.delete(statementTemplates)
    pickReturns(CSV)
    await store().pickFile()
    const template = buildTemplate(
      null,
      { type: 'choose-header-row', rowIndex: 3 },
      { type: 'choose-date-format', format: 'dd/MM/yyyy' },
      { type: 'edit', field: 'name', value: 'Savings' },
      { type: 'edit', field: 'bank', value: 'Fixture Bank' }
    )

    const saving = store().saveTemplate(template)
    store().cancel()

    expect(await saving).toBe('failed')
    expect(store().step).toEqual({ kind: 'pick', notice: null })
    expect(store().plan).toBeNull()
    expect(await local.db.select().from(transactions)).toHaveLength(0)
  })

  it('edits a default as a copy that replaces it, leaving the default as it was', async () => {
    await local.db.delete(statementTemplates)
    const builtIn: StatementTemplate = { ...FIXTURE_TEMPLATE, id: 'fixture-default', name: 'Fixture default' }
    mockExtraDefaults = [builtIn]
    const before = JSON.stringify(builtIn)
    pickReturns(CSV)

    await store().pickFile({ template: { templateId: 'fixture-default' } })

    expect(store()).toMatchObject({
      step: { kind: 'build-template' },
      purpose: 'template',
      templateTarget: { base: builtIn, rowId: null },
    })
    const template = buildTemplate(
      builtIn,
      { type: 'assign-role', columnIndex: 2, role: null },
      { type: 'edit', field: 'name', value: 'My copy' }
    )
    expect(await store().saveTemplate(template)).toBe('saved')

    const rows = await local.db.select().from(statementTemplates)
    expect(rows).toHaveLength(1)
    expect(JSON.parse(rows[0].definition)).toMatchObject({ name: 'My copy', copyOf: 'fixture-default' })
    expect(JSON.stringify(builtIn)).toBe(before)

    // The next import uses the copy, without asking which of the two it is
    store().reset()
    pickReturns(CSV)
    await store().pickFile()
    expect(store().step).toEqual({ kind: 'summary', changed: false })
    expect(store().plan?.input.template).toMatchObject({ id: String(rows[0].id), name: 'My copy' })
  })

  it("edits the user's own template in place, keeping what it is a copy of", async () => {
    const [own] = await local.db.select().from(statementTemplates)
    await local.db
      .update(statementTemplates)
      .set({ definition: JSON.stringify({ ...FIXTURE_TEMPLATE, copyOf: 'some-default' }) })
    pickReturns(CSV)

    await store().pickFile({ template: { templateId: String(own.id) } })
    expect(store().templateTarget).toMatchObject({ rowId: own.id })
    const base = store().templateTarget?.base ?? null
    expect(await store().saveTemplate(buildTemplate(base, { type: 'edit', field: 'name', value: 'Renamed' }))).toBe(
      'saved'
    )

    const rows = await local.db.select().from(statementTemplates)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: own.id, name: 'Renamed' })
    expect(JSON.parse(rows[0].definition).copyOf).toBe('some-default')
  })

  it('asks for the password before building a template from a protected file', async () => {
    pickReturns(ENCRYPTED, 'statement.xlsx')

    await store().pickFile({ template: { templateId: null } })
    expect(store().step).toEqual({ kind: 'password', wrongPassword: false })

    await store().submitPassword(FIXTURE_PASSWORD)
    expect(store().step).toEqual({ kind: 'build-template' })
    expect(store().sheetRows?.length).toBeGreaterThan(0)
    expect(store().builder).toMatchObject({ step: 'header', base: null, headerRowIndex: null })
  })

  it('keeps the builder marks in the store, and forgets them on reset', async () => {
    await local.db.delete(statementTemplates)
    pickReturns(CSV)
    await store().pickFile()

    store().updateBuilder({ type: 'choose-header-row', rowIndex: 3 })
    store().updateBuilder({ type: 'go-to', step: 'columns' })
    expect(store().builder).toMatchObject({ step: 'columns', headerRowIndex: 3 })
    store().reset()
    expect(store().builder).toBeNull()
    // Nothing to change without a builder
    store().updateBuilder({ type: 'go-to', step: 'header' })
    expect(store().builder).toBeNull()
  })

  it('says when the template to edit no longer exists', async () => {
    pickReturns(CSV)

    await store().pickFile({ template: { templateId: '999' } })

    expect(store().step).toEqual({ kind: 'error', message: 'This template no longer exists.' })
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

  it('stops reading when cancelled: nothing is planned or added', async () => {
    let finishRead: (bytes: Uint8Array) => void = () => {}
    mockPick.mockResolvedValueOnce({ kind: 'picked', file: { uri: 'content://x', name: 'statement.csv' } })
    mockRead.mockReturnValueOnce(new Promise<Uint8Array>((resolve) => (finishRead = resolve)))

    const picking = store().pickFile()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(store().step).toEqual({ kind: 'reading' })
    store().cancel()
    finishRead(CSV)
    await picking

    expect(store().step).toEqual({ kind: 'pick', notice: null })
    expect(store().plan).toBeNull()
  })

  it('stops checking for duplicates when cancelled: nothing is added', async () => {
    const unsubscribe = useStatementImportStore.subscribe((state) => {
      if (state.step.kind === 'planning') state.cancel()
    })
    pickReturns(CSV)

    await store().pickFile()
    unsubscribe()

    expect(store()).toMatchObject({ step: { kind: 'pick', notice: null }, plan: null, rowCount: null })
    expect(await local.db.select().from(statementImports)).toHaveLength(0)
    expect(await local.db.select().from(transactions)).toHaveLength(0)
  })

  it('keeps importing when cancelled while importing', async () => {
    pickReturns(CSV)
    await store().pickFile()
    expect(store().rowCount).toBe(5)
    const unsubscribe = useStatementImportStore.subscribe((state) => {
      if (state.step.kind === 'importing') state.cancel()
    })

    expect(await store().continueFromSummary()).toBe('committed')
    unsubscribe()

    expect(store().step).toEqual({ kind: 'merchants' })
    expect(await local.db.select().from(transactions)).toHaveLength(5)
  })

  it('builds a new template from the same file when none of the templates that fit is right', async () => {
    await local.db.insert(statementTemplates).values({
      name: 'Fixture copy',
      bank: null,
      definition: JSON.stringify(FIXTURE_TEMPLATE),
    })
    pickReturns(CSV)
    await store().pickFile()

    await store().buildNewTemplate()

    expect(store()).toMatchObject({
      step: { kind: 'build-template' },
      purpose: 'import',
      templateTarget: { base: null, rowId: null },
    })
    expect(store().sheetRows?.length).toBeGreaterThan(0)
    expect(mockRead).toHaveBeenCalledTimes(1)
  })

  it('opens the template that could not read the file at its columns step', async () => {
    await local.db.insert(statementTemplates).values({
      name: 'Fixture copy',
      bank: null,
      definition: JSON.stringify(FIXTURE_TEMPLATE),
    })
    const wrong: StatementTemplate = {
      ...FIXTURE_TEMPLATE,
      id: 'other',
      name: 'Other bank',
      columns: FIXTURE_TEMPLATE.columns.map((column) => ({ ...column, header: `${column.header} X` })),
    }
    const [row] = await local.db
      .insert(statementTemplates)
      .values({ name: wrong.name, bank: null, definition: JSON.stringify(wrong) })
      .returning()
    pickReturns(CSV)
    await store().pickFile()

    await store().chooseTemplate(String(row.id))
    expect(store().step).toEqual({
      kind: 'error',
      message: expect.stringMatching(/couldn’t find the columns of Other bank/),
      templateId: String(row.id),
    })
    expect(store().sheetRows?.length).toBeGreaterThan(0)

    await store().editFailedTemplate()
    expect(store()).toMatchObject({
      step: { kind: 'build-template', startAt: 'columns' },
      templateTarget: { rowId: row.id, base: { name: 'Other bank' } },
      // The header row of Other bank is not in the file, so the builder starts at the header row
      builder: { step: 'header', base: { name: 'Other bank' } },
    })
  })

  it('says so when the file cannot be read', async () => {
    pickReturns(new Uint8Array())

    await store().pickFile()

    expect(store().step).toEqual({ kind: 'error', message: expect.stringMatching(/couldn’t read this file/) })
  })

  it('shows an error step when something fails', async () => {
    mockPick.mockResolvedValueOnce({ kind: 'picked', file: { uri: 'content://x', name: 'x.csv' } })
    mockRead.mockRejectedValueOnce(new Error('Permission denied'))

    await store().pickFile()

    expect(store().step).toEqual({ kind: 'error', message: expect.stringMatching(/^Something went wrong/) })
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

  it('goes back from the review to the summary, keeping the answers', async () => {
    await addCafeSms()
    pickReturns(CSV)
    await store().pickFile()
    await store().continueFromSummary()
    store().setSeparate(1, true)

    store().backToSummary()

    expect(store()).toMatchObject({ step: { kind: 'summary', changed: false }, separate: [1] })
    expect(await store().continueFromSummary()).toBe('review')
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

  describe('the made-up statements of the device tests (.maestro/files/statements)', () => {
    const file = (name: string) =>
      new Uint8Array(fs.readFileSync(path.join(__dirname, '../../.maestro/files/statements', name)))

    beforeEach(async () => {
      // Only the built-in templates, as on a fresh phone
      await local.db.delete(statementTemplates)
    })

    it('imports the normal file with the built-in SBI template', async () => {
      pickReturns(file('rose-test-normal.csv'), 'rose-test-normal.csv')
      await store().pickFile()

      expect(store().step).toEqual({ kind: 'summary', changed: false })
      expect(store().plan?.input.template.id).toBe('sbi-savings')
      expect(store().plan?.summary).toMatchObject({ rowCount: 6, inserts: 6, toReview: 0 })
      expect(await store().continueFromSummary()).toBe('committed')
      expect(store().report).toMatchObject({ inserted: 6 })
    })

    it('asks for the password of the protected file, then builds a template for its layout', async () => {
      pickReturns(file('rose-test-protected.xlsx'), 'rose-test-protected.xlsx')
      await store().pickFile()
      expect(store().step).toEqual({ kind: 'password', wrongPassword: false })

      await store().submitPassword('wrong')
      expect(store().step).toEqual({ kind: 'password', wrongPassword: true })
      await store().submitPassword(FIXTURE_PASSWORD)
      expect(store().step).toEqual({ kind: 'build-template' })
    })

    it('asks which template reads the file that fits two', async () => {
      pickReturns(file('rose-test-two-templates.csv'), 'rose-test-two-templates.csv')
      await store().pickFile()

      expect(store().step).toEqual({
        kind: 'choose-template',
        templates: [
          { id: 'hdfc-savings', name: 'HDFC savings account', bank: 'HDFC', origin: 'built-in' },
          { id: 'sbi-savings', name: 'SBI savings account', bank: 'SBI', origin: 'built-in' },
        ],
      })
      await store().chooseTemplate('hdfc-savings')
      expect(store().plan?.summary).toMatchObject({ rowCount: 2, inserts: 2 })
    })

    describe('the headings of a saved template (#286)', () => {
      // A made-up statement of the Union Bank layout of the statements seed: none of its headings is a fixed word
      // but Txn Date, so the builder marks only the date until a template knows them
      const UNION = new TextEncoder().encode(
        [
          'Sample Union Bank',
          'Txn Date,Payee,Paid out,Money in',
          '14/04/2026,UPI SAMPLE GROCER,640.00,',
          '18/04/2026,UPI METRO FUEL,"2,200.00",',
        ].join('\n')
      )
      const KNOWN = 'rose-test-known-headings.csv'
      // Its header row: Date, Payee, Paid out, Money in, Balance
      const KNOWN_HEADER = 3

      async function saveUnionTemplate(): Promise<void> {
        pickReturns(UNION, 'union.csv')
        await store().pickFile()
        store().updateBuilder({ type: 'choose-header-row', rowIndex: 1 })
        expect(store().builder?.roles).toEqual({ date: 0 })
        const template = buildTemplate(
          null,
          { type: 'assign-role', columnIndex: 1, role: 'narration' },
          { type: 'assign-role', columnIndex: 2, role: 'debit' },
          { type: 'assign-role', columnIndex: 3, role: 'credit' },
          { type: 'edit', field: 'name', value: 'Union Bank savings' },
          { type: 'edit', field: 'bank', value: 'Union Bank' }
        )
        expect(await store().saveTemplate(template)).toBe('importing')
        store().reset()
      }

      async function marksOfKnownFile(options?: { template: { templateId: string | null } }) {
        pickReturns(file(KNOWN), KNOWN)
        await store().pickFile(options)
        expect(store().step).toEqual({ kind: 'build-template' })
        store().updateBuilder({ type: 'choose-header-row', rowIndex: KNOWN_HEADER })
        const marks = { roles: store().builder?.roles, detected: store().builder?.detected }
        store().reset()
        return marks
      }

      it('marks the next unknown file with them, in the import and from Settings, until the template is deleted', async () => {
        expect((await marksOfKnownFile()).roles).toEqual({ date: 0 })
        await saveUnionTemplate()

        const marked = { date: 0, narration: 1, debit: 2, credit: 3 }
        expect(await marksOfKnownFile()).toEqual({ roles: marked, detected: marked })
        expect((await marksOfKnownFile({ template: { templateId: null } })).roles).toEqual(marked)

        const [saved] = await local.db.select().from(statementTemplates)
        await deleteUserTemplate(local.db, saved.id)
        expect((await marksOfKnownFile()).roles).toEqual({ date: 0 })
        expect((await marksOfKnownFile({ template: { templateId: null } })).roles).toEqual({ date: 0 })
      })

      it('marks with them when another template is built from the same file, and imports nothing unsaved', async () => {
        await saveUnionTemplate()
        const before = await local.db.select().from(transactions)

        // A file two built-in templates fit: the user builds a new one instead
        pickReturns(file('rose-test-two-templates.csv'), 'rose-test-two-templates.csv')
        await store().pickFile()
        expect(store().step.kind).toBe('choose-template')
        await store().buildNewTemplate()
        expect(store().builder?.known.own.get('payee')).toBe('narration')
        store().reset()

        expect(await local.db.select().from(transactions)).toEqual(before)
      })
    })

    it('fails on the broken file without adding anything', async () => {
      pickReturns(file('rose-test-broken.xlsx'), 'rose-test-broken.xlsx')
      await store().pickFile()

      expect(store().step).toEqual({ kind: 'error', message: expect.stringMatching(/couldn’t read this file/) })
      expect(await local.db.select().from(transactions)).toHaveLength(0)
    })
  })

  it('starts over on reset', async () => {
    pickReturns(CSV)
    await store().pickFile()

    store().reset()

    expect(store()).toMatchObject({
      step: { kind: 'pick', notice: null },
      purpose: 'import',
      plan: null,
      file: null,
      sheetRows: null,
      templateTarget: null,
      separate: [],
    })
  })
})
