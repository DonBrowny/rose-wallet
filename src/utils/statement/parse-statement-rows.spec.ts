import { parseStatementRows } from './parse-statement-rows'
import type { StatementCell, StatementParseResult, StatementParseSuccess, StatementTemplate } from './types'

const template: StatementTemplate = {
  id: 'sample',
  name: 'Sample bank',
  bank: 'SAMPLE',
  columns: [
    { role: 'date', header: 'Date', format: 'dd/MM/yyyy' },
    { role: 'narration', header: 'Narration' },
    { role: 'ref', header: 'Ref' },
    { role: 'debit', header: 'Debit' },
    { role: 'credit', header: 'Credit' },
  ],
}

const HEADER: StatementCell[] = ['Date', 'Narration', 'Ref', 'Debit', 'Credit']

function ok(result: StatementParseResult): StatementParseSuccess {
  if (!result.ok) throw new Error(`expected a parse, got ${JSON.stringify(result.error)}`)
  return result
}

function summary(result: StatementParseResult) {
  return ok(result).rows.map(({ rowIndex, date, narration, amount, type }) => ({
    rowIndex,
    date,
    narration,
    amount,
    type,
  }))
}

describe('parseStatementRows', () => {
  describe('header row', () => {
    it('finds the header below account details, ignoring case, spacing and extra columns', () => {
      const rows: StatementCell[][] = [
        ['Sample Bank'],
        ['Account holder', 'Test User'],
        ['  DATE ', 'Value  Date', 'narration', 'REF', 'debit', 'Credit', 'Balance'],
        ['01/04/2024', '01/04/2024', 'SAMPLE SHOP', 'R1', '100', null, '900'],
      ]

      const result = ok(parseStatementRows(rows, template))

      expect(result.headerRowIndex).toBe(2)
      expect(result.rows).toEqual([
        { rowIndex: 3, date: '2024-04-01', narration: 'SAMPLE SHOP', ref: 'R1', amount: 100, type: 'debit' },
      ])
    })

    it('only looks at the first 100 rows', () => {
      const rows: StatementCell[][] = [...Array.from({ length: 100 }, () => ['filler']), HEADER]

      const result = parseStatementRows(rows, template)

      expect(result.ok).toBe(false)
    })

    it('returns the closest candidate row when no row has every header', () => {
      const rows: StatementCell[][] = [
        ['Date', 'Other'],
        ['Date', 'Narration', null, 'Withdrawals', 'Deposits'],
        ['01/04/2024', 'SAMPLE SHOP', null, '100', null],
      ]

      const result = parseStatementRows(rows, template)

      expect(result).toEqual({
        ok: false,
        error: {
          code: 'header-not-found',
          closest: { rowIndex: 1, matched: 2, total: 5, cells: ['Date', 'Narration', 'Withdrawals', 'Deposits'] },
        },
      })
    })

    it('returns a null candidate when no header matches at all', () => {
      const result = parseStatementRows([['nothing'], []], template)

      expect(result).toEqual({ ok: false, error: { code: 'header-not-found', closest: null } })
    })
  })

  it('returns the template problems instead of throwing on an invalid template', () => {
    const broken = { ...template, columns: template.columns.filter((column) => column.role !== 'narration') }

    const result = parseStatementRows([HEADER], broken)

    expect(result).toEqual({
      ok: false,
      error: { code: 'invalid-template', problems: ['columns need a "narration" column'] },
    })
  })

  it('skips separator rows with non-date text before the first transaction', () => {
    const rows: StatementCell[][] = [
      HEADER,
      ['********', '********', '********', '********', '********'],
      ['Opening balance', null, null, null, null],
      ['01/04/2024', 'SAMPLE SHOP', null, '100', null],
    ]

    expect(summary(parseStatementRows(rows, template))).toEqual([
      { rowIndex: 3, date: '2024-04-01', narration: 'SAMPLE SHOP', amount: 100, type: 'debit' },
    ])
  })

  describe('merged date cells', () => {
    it('gives a row with an empty date cell the last seen date when it has a narration and an amount', () => {
      const rows: StatementCell[][] = [
        HEADER,
        ['01/04/2024', 'SAMPLE SHOP', null, '100', null],
        [null, 'SAMPLE CAFE', null, '40', null],
        ['', 'SAMPLE REFUND', null, null, '25'],
      ]

      expect(summary(parseStatementRows(rows, template))).toEqual([
        { rowIndex: 1, date: '2024-04-01', narration: 'SAMPLE SHOP', amount: 100, type: 'debit' },
        { rowIndex: 2, date: '2024-04-01', narration: 'SAMPLE CAFE', amount: 40, type: 'debit' },
        { rowIndex: 3, date: '2024-04-01', narration: 'SAMPLE REFUND', amount: 25, type: 'credit' },
      ])
    })

    it('skips an empty-date row without its own narration (a totals row)', () => {
      const rows: StatementCell[][] = [
        HEADER,
        ['01/04/2024', 'SAMPLE SHOP', null, '100', null],
        [null, null, null, '100', null],
      ]

      expect(summary(parseStatementRows(rows, template))).toHaveLength(1)
    })

    it('skips an empty-date row before any date has been seen', () => {
      const rows: StatementCell[][] = [
        HEADER,
        [null, 'ORPHAN', null, '5', null],
        ['01/04/2024', 'SHOP', null, '1', null],
      ]

      expect(summary(parseStatementRows(rows, template)).map((row) => row.narration)).toEqual(['SHOP'])
    })
  })

  describe('end of table', () => {
    it('does not end the table on blank rows', () => {
      const rows: StatementCell[][] = [
        HEADER,
        ['01/04/2024', 'FIRST', null, '1', null],
        [],
        [null, null, null, null, null],
        ['  ', '', '', '', ''],
        ['02/04/2024', 'SECOND', null, '2', null],
      ]

      expect(summary(parseStatementRows(rows, template)).map((row) => row.narration)).toEqual(['FIRST', 'SECOND'])
    })

    it('stops at non-date text in the date column after the first transaction', () => {
      const rows: StatementCell[][] = [
        HEADER,
        ['01/04/2024', 'FIRST', null, '1', null],
        ['Closing balance', null, null, '1', null],
        ['Generated on 30/04/2024'],
      ]

      const result = ok(parseStatementRows(rows, template))

      expect(result.rows.map((row) => row.narration)).toEqual(['FIRST'])
      expect(result.warnings).toEqual([])
    })

    it('warns when transaction-shaped rows exist after the footer', () => {
      const rows: StatementCell[][] = [
        HEADER,
        ['01/04/2024', 'FIRST', null, '1', null],
        ['Page 1 of 2'],
        ['Continued'],
        ['03/04/2024', 'HIDDEN', null, '3', null],
      ]

      const result = ok(parseStatementRows(rows, template))

      expect(result.rows.map((row) => row.narration)).toEqual(['FIRST'])
      expect(result.warnings).toEqual([
        {
          code: 'rows-after-footer',
          rowIndex: 4,
          message: 'The table ended at row 3, but row 5 also looks like a transaction',
        },
      ])
    })

    it('does not warn for dated rows without an amount after the footer', () => {
      const rows: StatementCell[][] = [
        HEADER,
        ['01/04/2024', 'FIRST', null, '1', null],
        ['Summary'],
        ['30/04/2024', 'Statement generated', null, null, null],
      ]

      expect(ok(parseStatementRows(rows, template)).warnings).toEqual([])
    })
  })

  it('skips rows with blank amounts, and warns on rows with both a debit and a credit', () => {
    const rows: StatementCell[][] = [
      HEADER,
      ['01/04/2024', 'NO AMOUNT', null, null, null],
      ['02/04/2024', 'BOTH', null, '10', '10'],
    ]

    const result = ok(parseStatementRows(rows, template))

    expect(result.rows).toEqual([])
    expect(result.warnings).toEqual([
      { code: 'ambiguous-amount', rowIndex: 2, message: 'Row 3 has both a debit and a credit amount; it was skipped' },
    ])
  })

  it('warns on dated rows whose amount the template cannot read, but not on placeholders', () => {
    const rows: StatementCell[][] = [
      HEADER,
      ['01/04/2024', 'SAMPLE SHOP', null, '1,299.00 Dr.', null],
      [null, 'SAMPLE CAFE', null, '40 USD', null],
      ['02/04/2024', 'PLACEHOLDER', null, '-', '-'],
      [null, null, null, 'Total 1,339', null],
    ]

    const result = ok(parseStatementRows(rows, template))

    expect(result.rows).toEqual([])
    expect(result.warnings.map(({ code, rowIndex }) => ({ code, rowIndex }))).toEqual([
      { code: 'unreadable-amount', rowIndex: 1 },
      { code: 'unreadable-amount', rowIndex: 2 },
    ])
    expect(result.warnings[0].message).toBe('Row 2 has an amount the template cannot read; it was skipped')
  })

  it('reads the non-zero side when the unused column holds 0.00, and keeps zero-amount rows', () => {
    const rows: StatementCell[][] = [
      HEADER,
      ['01/04/2024', 'SAMPLE CAFE', null, '75.00', '0.00'],
      ['02/04/2024', 'SAMPLE REFUND', null, 0, '75'],
      ['03/04/2024', 'CARD VERIFICATION', null, '0.00', null],
      ['04/04/2024', 'ZERO CREDIT', null, null, 0],
      ['05/04/2024', 'ZERO BOTH', null, '0.00', '0.00'],
    ]

    const result = ok(parseStatementRows(rows, template))

    expect(result.rows.map(({ narration, amount, type }) => ({ narration, amount, type }))).toEqual([
      { narration: 'SAMPLE CAFE', amount: 75, type: 'debit' },
      { narration: 'SAMPLE REFUND', amount: 75, type: 'credit' },
      { narration: 'CARD VERIFICATION', amount: 0, type: 'debit' },
      { narration: 'ZERO CREDIT', amount: 0, type: 'credit' },
      { narration: 'ZERO BOTH', amount: 0, type: 'debit' },
    ])
    expect(result.warnings).toEqual([])
  })

  it('reads a single amount column with a credit marker', () => {
    const cardTemplate: StatementTemplate = {
      id: 'card',
      name: 'Sample card',
      bank: 'SAMPLE',
      columns: [
        { role: 'date', header: 'Date', format: 'd-M-yyyy' },
        { role: 'narration', header: 'Details' },
        { role: 'amount', header: 'Amount' },
      ],
    }
    const rows: StatementCell[][] = [
      ['Date', 'Details', 'Amount'],
      ['1-4-2024', 'SPEND', '100.00'],
      ['2-4-2024', 'PAYMENT', '500.00 CR'],
      ['3-4-2024', 'REVERSAL', -20],
    ]

    expect(summary(parseStatementRows(rows, cardTemplate))).toEqual([
      { rowIndex: 1, date: '2024-04-01', narration: 'SPEND', amount: 100, type: 'debit' },
      { rowIndex: 2, date: '2024-04-02', narration: 'PAYMENT', amount: 500, type: 'credit' },
      { rowIndex: 3, date: '2024-04-03', narration: 'REVERSAL', amount: 20, type: 'credit' },
    ])
  })

  it('cleans narrations and leaves ref empty when the cell is blank', () => {
    const rows: StatementCell[][] = [HEADER, ['01/04/2024', ' TO SAMPLE ST\nORES   LTD ', '  ', '1', null]]

    const [row] = ok(parseStatementRows(rows, template)).rows

    expect(row.narration).toBe('TO SAMPLE STORES LTD')
    expect(row.ref).toBe('')
  })

  it('reads meta values from the rows above the header', () => {
    const withMeta: StatementTemplate = {
      ...template,
      meta: [
        { field: 'accountNumber', label: 'Account No' },
        { field: 'branch', label: 'Branch' },
      ],
    }
    const rows: StatementCell[][] = [
      ['Account No', null, 'XXXXXXXX5678'],
      ['Branch: Sample Nagar'],
      HEADER,
      ['Branch: Not meta'],
    ]

    expect(ok(parseStatementRows(rows, withMeta)).meta).toEqual({ accountNumber: '5678', branch: 'Sample Nagar' })
  })
})
