import { buildTemplateFromMapping, type ColumnMapping, type TemplateMapping } from './build-template-from-mapping'
import { defaultTemplates } from './default-templates'
import { findHeaderRowCandidates } from './find-header-row-candidates'
import { hdfcSavingsRows, iciciCreditCardRows, sbiSavingsRows } from './fixtures/statement-fixtures'
import { inferDateFormat } from './infer-date-format'
import { parseStatementRows } from './parse-statement-rows'
import type { StatementCell, StatementTemplate } from './types'

function defaultTemplate(id: string): StatementTemplate {
  const found = defaultTemplates.find((entry) => entry.id === id)
  if (!found) throw new Error(`no default template ${id}`)
  return found
}

/** What the template screen does: take the top header candidate, infer the date format, map columns. */
function buildFromFixture(rows: StatementCell[][], columns: ColumnMapping[]): StatementTemplate {
  const [candidate] = findHeaderRowCandidates(rows)
  const dateColumn = columns.find((column) => column.role === 'date')!.columnIndex
  const inference = inferDateFormat(rows.slice(candidate.rowIndex + 1).map((row) => row[dateColumn]))
  // An ambiguous column is a question for the user; day first is what they would pick here
  const format = inference.kind === 'ambiguous' ? inference.formats[0] : 'format' in inference ? inference.format : ''

  const result = buildTemplateFromMapping({
    id: 'user-1',
    name: 'Mine',
    bank: 'Mine',
    headerRow: rows[candidate.rowIndex],
    columns: columns.map((column) => (column.role === 'date' ? { ...column, format } : column)),
  })
  if (!result.ok) throw new Error(`expected a template, got ${result.problems.join('; ')}`)
  return result.template
}

function parsedRows(rows: StatementCell[][], template: StatementTemplate) {
  const result = parseStatementRows(rows, template)
  if (!result.ok) throw new Error(`expected a parse, got ${JSON.stringify(result.error)}`)
  return result.rows
}

const baseMapping: TemplateMapping = {
  id: 'user-1',
  name: 'Mine',
  bank: 'Example',
  headerRow: ['Txn  Date', 'Particulars', 'Amount', null, 'Amount'],
  columns: [
    { columnIndex: 0, role: 'date', format: 'dd/MM/yy' },
    { columnIndex: 1, role: 'narration' },
    { columnIndex: 2, role: 'amount', crMarker: 'CR' },
  ],
}

describe('buildTemplateFromMapping', () => {
  it.each([
    [
      'HDFC savings',
      hdfcSavingsRows,
      'hdfc-savings',
      [
        { columnIndex: 0, role: 'date' },
        { columnIndex: 1, role: 'narration' },
        { columnIndex: 2, role: 'ref' },
        { columnIndex: 4, role: 'debit' },
        { columnIndex: 5, role: 'credit' },
      ],
    ],
    [
      'SBI savings',
      sbiSavingsRows,
      'sbi-savings',
      [
        { columnIndex: 0, role: 'date' },
        { columnIndex: 1, role: 'narration' },
        { columnIndex: 3, role: 'debit' },
        { columnIndex: 4, role: 'credit' },
      ],
    ],
    [
      'ICICI credit card',
      iciciCreditCardRows,
      'icici-credit-card',
      [
        { columnIndex: 1, role: 'date' },
        { columnIndex: 2, role: 'narration' },
        { columnIndex: 3, role: 'amount', crMarker: 'Cr.', drMarker: 'Dr.' },
      ],
    ],
  ] as [string, StatementCell[][], string, ColumnMapping[]][])(
    'builds a template that parses the %s fixture like the default does',
    (_label, rows, defaultId, columns) => {
      const template = buildFromFixture(rows, columns)

      expect(template.columns).toEqual(defaultTemplate(defaultId).columns)
      expect(parsedRows(rows, template)).toEqual(parsedRows(rows, defaultTemplate(defaultId)))
    }
  )

  it('keeps the mapping order, collapses header whitespace and drops options a role does not use', () => {
    const result = buildTemplateFromMapping({
      ...baseMapping,
      sheet: 1,
      columns: [
        { columnIndex: 1, role: 'narration', format: 'dd/MM/yy', crMarker: 'CR' },
        { columnIndex: 0, role: 'date', format: 'dd/MM/yy', crMarker: 'CR' },
        { columnIndex: 2, role: 'amount', format: 'dd/MM/yy', crMarker: 'CR' },
      ],
      meta: [{ field: 'accountNumber', label: 'A/c No' }],
    })

    expect(result).toEqual({
      ok: true,
      template: {
        id: 'user-1',
        name: 'Mine',
        bank: 'Example',
        sheet: 1,
        columns: [
          { role: 'narration', header: 'Particulars' },
          { role: 'date', header: 'Txn Date', format: 'dd/MM/yy' },
          { role: 'amount', header: 'Amount', crMarker: 'CR' },
        ],
        meta: [{ field: 'accountNumber', label: 'A/c No' }],
      },
    })
  })

  it('refuses a column without header text', () => {
    const result = buildTemplateFromMapping({
      ...baseMapping,
      columns: [...baseMapping.columns, { columnIndex: 3, role: 'ref' }, { columnIndex: 9, role: 'credit' }],
    })

    expect(result).toEqual({
      ok: false,
      problems: ['column 4 (ref) has no header text', 'column 10 (credit) has no header text'],
    })
  })

  it('refuses a column whose header also heads an earlier column', () => {
    const result = buildTemplateFromMapping({
      ...baseMapping,
      columns: [baseMapping.columns[0], baseMapping.columns[1], { columnIndex: 4, role: 'amount' }],
    })

    expect(result).toEqual({
      ok: false,
      problems: ['column 5 (amount) header "Amount" also heads column 3, which the parser would read instead'],
    })
  })

  it('returns the validator problems', () => {
    const result = buildTemplateFromMapping({
      ...baseMapping,
      bank: '',
      columns: [{ columnIndex: 0, role: 'date' }, baseMapping.columns[2]],
    })

    expect(result).toEqual({
      ok: false,
      problems: [
        'bank must be non-empty text',
        'columns[0] (date) needs a format such as "dd/MM/yy"',
        'columns need a "narration" column',
      ],
    })
  })
})
