import { defaultTemplates } from '@/utils/statement/default-templates'
import type { StatementTemplate } from '@/utils/statement/types'
import {
  FIXTURE_PASSWORD,
  FIXTURE_TEMPLATE,
  fixtureTextRows,
} from '@/utils/statement-file/fixtures/statement-sheet-fixture'
import { nodeStatementCrypto } from '@/utils/statement-file/node-statement-crypto'
import * as fs from 'fs'
import * as path from 'path'
import { prepareStatement, type PrepareStatementArgs } from './prepare-statement'

// Synthetic statements only (see statement-sheet-fixture.ts).
const ENCRYPTED = new Uint8Array(
  fs.readFileSync(path.join(__dirname, '../../utils/statement-file/fixtures/agile-encrypted.xlsx'))
)

function csvBytes(rows: string[][]): Uint8Array {
  const text = rows.map((row) => row.map((cell) => (cell.includes(',') ? `"${cell}"` : cell)).join(',')).join('\n')
  return new TextEncoder().encode(text)
}

function args(overrides: Partial<PrepareStatementArgs> = {}): PrepareStatementArgs {
  return {
    bytes: csvBytes(fixtureTextRows()),
    fileName: 'statement.csv',
    crypto: nodeStatementCrypto,
    templates: [FIXTURE_TEMPLATE, ...defaultTemplates],
    ...overrides,
  }
}

describe('prepareStatement', () => {
  it('reads, detects and parses a statement', async () => {
    const result = await prepareStatement(args())

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.template.id).toBe(FIXTURE_TEMPLATE.id)
    expect(result.headerRowIndex).toBe(3)
    expect(result.input.fileName).toBe('statement.csv')
    expect(result.input.meta?.accountNumber).toBe('4321')
    expect(result.input.rows).toHaveLength(5)
    expect(result.input.rows[0]).toMatchObject({ date: '2026-03-02', amount: 120, type: 'debit' })
  })

  it('asks for a password, rejects a wrong one, and decrypts with the right one', async () => {
    expect(await prepareStatement(args({ bytes: ENCRYPTED }))).toEqual({
      status: 'file-error',
      error: expect.objectContaining({ code: 'password-required' }),
    })
    expect(await prepareStatement(args({ bytes: ENCRYPTED, password: 'nope' }))).toEqual({
      status: 'file-error',
      error: expect.objectContaining({ code: 'wrong-password' }),
    })

    const result = await prepareStatement(args({ bytes: ENCRYPTED, password: FIXTURE_PASSWORD }))
    expect(result.status).toBe('ready')
  })

  it('reports a file it cannot read', async () => {
    const result = await prepareStatement(args({ bytes: new Uint8Array() }))

    expect(result).toEqual({ status: 'file-error', error: expect.objectContaining({ code: 'unreadable' }) })
  })

  it('lists the matches when several templates match, and uses the one picked', async () => {
    const copy: StatementTemplate = { ...FIXTURE_TEMPLATE, id: 'fixture-copy', name: 'Fixture copy' }
    const templates = [FIXTURE_TEMPLATE, copy]

    const several = await prepareStatement(args({ templates }))
    expect(several.status).toBe('several-templates')
    if (several.status !== 'several-templates') return
    expect(several.matches.map((match) => match.template.id)).toEqual(['fixture-bank', 'fixture-copy'])

    const picked = await prepareStatement(args({ templates, templateId: 'fixture-copy' }))
    expect(picked.status === 'ready' && picked.template.id).toBe('fixture-copy')
  })

  it('hands back the sheet when no template matches', async () => {
    const result = await prepareStatement(args({ templates: defaultTemplates }))

    expect(result.status).toBe('no-template')
    if (result.status !== 'no-template') return
    expect(result.rows[3]).toEqual(['Txn Date', 'Narration', 'Ref No', 'Debit', 'Credit', 'Balance'])
  })

  it('reports a template id that does not exist', async () => {
    expect(await prepareStatement(args({ templateId: 'missing' }))).toEqual({
      status: 'unknown-template',
      templateId: 'missing',
    })
  })

  it('reports a template that cannot parse the sheet', async () => {
    const broken: StatementTemplate = {
      ...FIXTURE_TEMPLATE,
      columns: FIXTURE_TEMPLATE.columns.filter((c) => c.role !== 'date'),
    }

    const result = await prepareStatement(args({ templates: [broken], templateId: broken.id }))

    expect(result.status === 'parse-error' && result.error.code).toBe('invalid-template')
  })
})
