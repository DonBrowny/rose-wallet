import { defaultTemplates } from './default-templates'
import { hdfcSavingsRows, iciciCreditCardRows, sbiSavingsRows } from './fixtures/statement-fixtures'
import { parseStatementRows } from './parse-statement-rows'
import type { StatementParseSuccess, StatementTemplate } from './types'
import { validateTemplate } from './validate-template'

function template(id: string): StatementTemplate {
  const found = defaultTemplates.find((entry) => entry.id === id)
  if (!found) throw new Error(`no default template ${id}`)
  return found
}

function parseOk(rows: Parameters<typeof parseStatementRows>[0], id: string): StatementParseSuccess {
  const result = parseStatementRows(rows, template(id))
  if (!result.ok) throw new Error(`expected a parse, got ${JSON.stringify(result.error)}`)
  return result
}

describe('defaultTemplates', () => {
  it('ships HDFC savings, SBI savings and ICICI credit card', () => {
    expect(defaultTemplates.map((entry) => entry.id)).toEqual(['hdfc-savings', 'sbi-savings', 'icici-credit-card'])
  })

  it.each(defaultTemplates.map((entry) => [entry.id, entry]))('%s is valid', (_id, entry) => {
    expect(validateTemplate(entry)).toEqual([])
  })

  it('parses an HDFC savings statement end to end', () => {
    const result = parseOk(hdfcSavingsRows, 'hdfc-savings')

    expect(result.headerRowIndex).toBe(6)
    expect(result.meta).toEqual({ accountNumber: '4321' })
    expect(result.warnings).toEqual([])
    expect(result.rows).toEqual([
      {
        rowIndex: 8,
        date: '2024-04-02',
        narration: 'UPI-ASHA STORES-ASHASTORES@OKEXAMPLE-EXMP0000001-400212345678-UPI',
        ref: '0000400212345678',
        amount: 250,
        type: 'debit',
      },
      {
        rowIndex: 9,
        date: '2024-04-05',
        narration: 'NEFT CR-EXMP0000002-SAMPLE PAYROLL LTD-APRIL SALARY',
        ref: 'EXMPN24096000001',
        amount: 50000,
        type: 'credit',
      },
      {
        rowIndex: 11,
        date: '2024-04-12',
        narration: 'POS 4160XXXXXXXX1234 SAMPLE FUEL STN',
        ref: '0000000000000000',
        amount: 1500,
        type: 'debit',
      },
    ])
  })

  it('parses an SBI savings statement end to end', () => {
    const result = parseOk(sbiSavingsRows, 'sbi-savings')

    expect(result.headerRowIndex).toBe(4)
    expect(result.meta).toEqual({ accountNumber: '8888' })
    expect(result.warnings).toEqual([])
    expect(result.rows).toEqual([
      {
        rowIndex: 5,
        date: '2024-04-01',
        narration: 'TO TRANSFER-UPI/DR/412345678901/ASHA STORES/EXMP/ashastores@okexample/UPI',
        ref: '',
        amount: 1250,
        type: 'debit',
      },
      {
        rowIndex: 6,
        date: '2024-04-01',
        narration: 'WDL TFR UPI/DR/412345678902/SUNRISE DA/UTIB/gpay-12345/NO R 0000012345678 AT 00001 SAMPLE NAGAR',
        ref: '',
        amount: 180,
        type: 'debit',
      },
      {
        rowIndex: 8,
        date: '2024-04-03',
        narration: 'BY TRANSFER-NEFT*EXMP0000003*SAMPLE REFUND',
        ref: '',
        amount: 499,
        type: 'credit',
      },
    ])
  })

  it('parses an ICICI credit card statement end to end', () => {
    const result = parseOk(iciciCreditCardRows, 'icici-credit-card')

    expect(result.headerRowIndex).toBe(3)
    expect(result.warnings).toEqual([])
    expect(result.rows.map(({ rowIndex, date, amount, type }) => ({ rowIndex, date, amount, type }))).toEqual([
      { rowIndex: 4, date: '2024-03-15', amount: 1299, type: 'debit' },
      { rowIndex: 5, date: '2024-03-18', amount: 5000, type: 'credit' },
      { rowIndex: 6, date: '2024-03-23', amount: 649, type: 'debit' },
      { rowIndex: 7, date: '2024-03-25', amount: 299, type: 'credit' },
    ])
    expect(result.rows[0].narration).toBe('SAMPLE ONLINE STORE MUMBAI IN')
    expect(result.rows.every((row) => row.ref === '')).toBe(true)
  })
})
