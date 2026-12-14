import { statementImports, statementTemplates, transactions } from '@/db/schema'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { defaultTemplates } from '@/utils/statement/default-templates'
import { parseStatementRows } from '@/utils/statement/parse-statement-rows'
import {
  FIXTURE_TEMPLATE,
  fixtureSheetRows,
  fixtureTextRows,
} from '@/utils/statement-file/fixtures/statement-sheet-fixture'
import { nodeStatementCrypto } from '@/utils/statement-file/node-statement-crypto'
import { importStatement } from './import-statement'
import { prepareStatement } from './prepare-statement'
import {
  deleteUserTemplate,
  listStatementTemplates,
  loadStatementTemplates,
  saveUserTemplate,
} from './statement-templates'

// Synthetic statements only (see statement-sheet-fixture.ts).

// The bundled defaults, plus the fixture layout as one more default
jest.mock('@/utils/statement/default-templates', () => {
  const actual = jest.requireActual('@/utils/statement/default-templates')
  const { FIXTURE_TEMPLATE } = jest.requireActual('@/utils/statement-file/fixtures/statement-sheet-fixture')
  return { defaultTemplates: [...actual.defaultTemplates, FIXTURE_TEMPLATE] }
})

function csvBytes(rows: string[][]): Uint8Array {
  const text = rows.map((row) => row.map((cell) => (cell.includes(',') ? `"${cell}"` : cell)).join(',')).join('\n')
  return new TextEncoder().encode(text)
}

describe('statement templates', () => {
  let dbFile: string
  let local: LocalSqliteDb

  beforeEach(async () => {
    dbFile = tempDbPath()
    local = await openLocalSqliteDb(dbFile)
  })

  afterEach(() => {
    local.client.close()
    removeDbFile(dbFile)
  })

  it('saves a new template and loads it before the defaults, with the row id as its id', async () => {
    const saved = await saveUserTemplate(local.db, FIXTURE_TEMPLATE, null)
    expect(saved.id).toMatch(/^\d+$/)

    const templates = await loadStatementTemplates(local.db)
    expect(templates.map((template) => template.id)).toEqual([saved.id, ...defaultTemplates.map((t) => t.id)])
    expect(templates[0]).toEqual({ ...FIXTURE_TEMPLATE, id: saved.id })
  })

  it('updates a template in place', async () => {
    const saved = await saveUserTemplate(local.db, FIXTURE_TEMPLATE, null)
    const rowId = Number(saved.id)
    await saveUserTemplate(local.db, { ...saved, name: 'Renamed', bank: 'Other Bank' }, rowId)

    const { user } = await listStatementTemplates(local.db)
    expect(user).toEqual([
      { rowId, template: { ...FIXTURE_TEMPLATE, id: saved.id, name: 'Renamed', bank: 'Other Bank' } },
    ])
  })

  it('replaces a default with the edited copy, and brings the default back when the copy is deleted', async () => {
    const original = defaultTemplates[0]
    const copy = await saveUserTemplate(local.db, { ...original, name: 'My copy', copyOf: original.id }, null)

    const list = await listStatementTemplates(local.db)
    expect(list.defaults[0].replacedBy?.template.id).toBe(copy.id)
    expect(list.defaults.slice(1).every((entry) => entry.replacedBy === null)).toBe(true)
    expect(list.defaults[0].template).toBe(original)

    const ids = (await loadStatementTemplates(local.db)).map((template) => template.id)
    expect(ids).toContain(copy.id)
    expect(ids).not.toContain(original.id)

    await deleteUserTemplate(local.db, Number(copy.id))
    expect((await loadStatementTemplates(local.db)).map((template) => template.id)).toEqual(
      defaultTemplates.map((template) => template.id)
    )
  })

  it('detects a statement with the copy alone, not as one of several matches', async () => {
    // The fixture layout is a default here (see the mock above)
    const copy = await saveUserTemplate(
      local.db,
      { ...FIXTURE_TEMPLATE, name: 'Copy', copyOf: FIXTURE_TEMPLATE.id },
      null
    )

    const result = await prepareStatement({
      bytes: csvBytes(fixtureTextRows()),
      fileName: 'statement.csv',
      crypto: nodeStatementCrypto,
      templates: await loadStatementTemplates(local.db),
    })
    expect(result.status === 'ready' && result.template.id).toBe(copy.id)
  })

  it('keeps transactions imported with a template after it is deleted', async () => {
    const saved = await saveUserTemplate(local.db, FIXTURE_TEMPLATE, null)
    const parsed = parseStatementRows(fixtureSheetRows(), saved)
    if (!parsed.ok) throw new Error('fixture should parse')
    await importStatement(
      local.db,
      { template: saved, fileName: 'statement.xlsx', rows: parsed.rows, meta: parsed.meta },
      { encryptNarration: (text) => text }
    )
    const before = await local.db.select().from(transactions)
    expect(before.length).toBeGreaterThan(0)

    await deleteUserTemplate(local.db, Number(saved.id))

    expect(await local.db.select().from(statementTemplates)).toEqual([])
    expect(await local.db.select().from(transactions)).toEqual(before)
    const [record] = await local.db.select().from(statementImports)
    expect(record).toMatchObject({ templateId: saved.id, templateName: FIXTURE_TEMPLATE.name })
  })

  it('skips a row whose definition is not JSON', async () => {
    await local.db.insert(statementTemplates).values({ name: 'Broken', bank: null, definition: '{' })
    expect(await loadStatementTemplates(local.db)).toEqual(defaultTemplates)
  })
})
