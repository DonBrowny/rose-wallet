import * as schema from '@/db/schema'
import { commitStatementImport, planStatementImport } from '@/services/statement-import/import-statement'
import { prepareStatement } from '@/services/statement-import/prepare-statement'
import { loadStatementTemplates, saveUserTemplate } from '@/services/statement-import/statement-templates'
import { nodeStatementCrypto } from '@/utils/statement-file/node-statement-crypto'
import { dryRunTemplate, savableTemplate } from '@/utils/statement-template-builder/dry-run-template'
import { columnsStepModel } from '@/utils/statement-template-builder/template-builder-model'
import {
  initTemplateBuilder,
  templateBuilderReducer,
  type TemplateBuilderAction,
} from '@/utils/statement-template-builder/template-builder-state'
import { parseStatementRows } from '@/utils/statement/parse-statement-rows'
import type { StatementTemplate } from '@/utils/statement/types'
import { drizzle } from 'drizzle-orm/expo-sqlite/driver'
import * as fs from 'fs'
import { DatabaseSync } from 'node:sqlite'
import * as os from 'os'
import * as path from 'path'
import { buildDatabase } from '../build-db'
import { runCheck } from '../check-runner'
import { expoSqliteOn } from '../node-expo-sqlite'
import { empty } from '../seeds/empty'
import { BUILT_TEMPLATE, templateBuilder } from './template-builder'

jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))

const FILE = path.join(__dirname, '../../../.maestro/files/statements/rose-test-new-layout.csv')

/** What the screen flow does in the builder: the header row, a role moved away and back, day first, the names. */
const FLOW: TemplateBuilderAction[] = [
  { type: 'choose-header-row', rowIndex: 4 },
  { type: 'go-to', step: 'columns' },
  { type: 'assign-role', columnIndex: 1, role: 'date' },
  { type: 'assign-role', columnIndex: 0, role: 'date' },
  { type: 'choose-date-format', format: 'dd/MM/yyyy' },
  { type: 'go-to', step: 'save' },
  { type: 'edit', field: 'name', value: BUILT_TEMPLATE.name },
  { type: 'edit', field: 'bank', value: BUILT_TEMPLATE.bank },
]

describe('template-builder', () => {
  let dir: string
  let db: DatabaseSync

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'template-builder-spec-'))
    const file = path.join(dir, 'app.db')
    buildDatabase(file, empty, { now: new Date(2026, 11, 21, 12) })
    db = new DatabaseSync(file)
  })

  afterEach(() => {
    db.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  /** The file, as the import services read it: no built-in template fits, so the builder gets its first sheet. */
  async function sheet() {
    const app = drizzle(expoSqliteOn(db) as never, { schema }) as never
    const prepared = await prepareStatement({
      bytes: new Uint8Array(fs.readFileSync(FILE)),
      fileName: 'rose-test-new-layout.csv',
      crypto: nodeStatementCrypto,
      templates: await loadStatementTemplates(app),
    })
    if (prepared.status !== 'no-template') throw new Error(`expected no template to fit, got ${prepared.status}`)
    return { app, rows: prepared.rows }
  }

  it('has eight columns and dates the builder asks about', async () => {
    const { rows } = await sheet()
    const columns = FLOW.slice(0, 2).reduce(templateBuilderReducer, initTemplateBuilder(rows, null))
    const model = columnsStepModel(columns)
    expect(model.columns).toHaveLength(8)
    expect(model.dateFormats?.options.map((option) => option.value)).toEqual(['dd/MM/yyyy', 'MM/dd/yyyy'])
    expect(model.problem).toBe('Pick how the dates are written.')
  })

  it('builds the template that reads the same rows as one written by hand, and passes after the import', async () => {
    const { app, rows } = await sheet()
    const state = FLOW.reduce(templateBuilderReducer, initTemplateBuilder(rows, null))
    const dryRun = dryRunTemplate(state)
    const template = savableTemplate(state, dryRun)
    expect(template).toEqual({ id: 'new-template', ...BUILT_TEMPLATE })

    const byHand = { id: 'by-hand', ...BUILT_TEMPLATE } as StatementTemplate
    const expected = parseStatementRows(rows, byHand)
    expect(dryRun.ok && dryRun.rows).toEqual(expected.ok && expected.rows)

    const saved = await saveUserTemplate(app, template!, null)
    const parsed = parseStatementRows(rows, saved)
    if (!parsed.ok) throw new Error('expected the saved template to read the file')
    const plan = await planStatementImport(app, {
      template: saved,
      fileName: 'rose-test-new-layout.csv',
      rows: parsed.rows,
      meta: parsed.meta,
    })
    await commitStatementImport(app, plan, { separate: [] }, { encryptNarration: (text) => `enc:${btoa(text)}` })

    const { lines, passed } = runCheck(templateBuilder, db, {})
    expect(lines.filter((line) => !line.startsWith('PASS'))).toEqual([])
    expect(passed).toBe(true)
  })

  it('fails before anything is built', () => {
    expect(runCheck(templateBuilder, db, {}).passed).toBe(false)
  })
})
