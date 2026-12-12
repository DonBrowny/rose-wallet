import type { StatementTemplate } from './types'
import { validateTemplate } from './validate-template'

const valid: StatementTemplate = {
  id: 'sample',
  name: 'Sample bank',
  bank: 'SAMPLE',
  sheet: 0,
  columns: [
    { role: 'date', header: 'Date', format: 'dd/MM/yy' },
    { role: 'narration', header: 'Narration' },
    { role: 'debit', header: 'Debit' },
    { role: 'credit', header: 'Credit' },
  ],
  meta: [{ field: 'accountNumber', label: 'Account No' }],
}

function withColumns(columns: unknown[]) {
  return { ...valid, columns }
}

describe('validateTemplate', () => {
  it('accepts a valid debit/credit template and a valid single-amount template', () => {
    expect(validateTemplate(valid)).toEqual([])
    expect(
      validateTemplate(
        withColumns([
          { role: 'date', header: 'Date', format: 'd-M-yyyy' },
          { role: 'narration', header: 'Details' },
          { role: 'amount', header: 'Amount', crMarker: 'Cr.' },
        ])
      )
    ).toEqual([])
  })

  it('rejects non-objects', () => {
    expect(validateTemplate(null)).toEqual(['template must be an object'])
    expect(validateTemplate([])).toEqual(['template must be an object'])
  })

  it('requires id, name, bank and a valid sheet', () => {
    expect(validateTemplate({ ...valid, id: '', name: undefined, bank: 3, sheet: -1 })).toEqual([
      'id must be non-empty text',
      'name must be non-empty text',
      'bank must be non-empty text',
      'sheet must be a whole number, 0 or more',
    ])
  })

  it('requires a non-empty column list', () => {
    expect(validateTemplate(withColumns([]))).toEqual(['columns must be a non-empty list'])
  })

  it('requires date, narration and debit or amount', () => {
    expect(validateTemplate(withColumns([{ role: 'credit', header: 'Credit' }]))).toEqual([
      'columns need a "date" column',
      'columns need a "narration" column',
      'columns need a "debit" column or one "amount" column',
    ])
  })

  it('requires a supported date format', () => {
    const columns = (format?: string) => [
      { role: 'date', header: 'Date', format },
      { role: 'narration', header: 'Narration' },
      { role: 'debit', header: 'Debit' },
    ]

    expect(validateTemplate(withColumns(columns()))).toEqual(['columns[0] (date) needs a format such as "dd/MM/yy"'])
    expect(validateTemplate(withColumns(columns('dd MMM yyyy')))).toEqual([
      'date format "dd MMM yyyy" needs exactly one day (d, dd), month (M, MM) and year (yy, yyyy) token',
    ])
    expect(validateTemplate(withColumns(columns('dd/MM/yy HH:mm')))).toEqual([
      'date format "dd/MM/yy HH:mm" has letters other than d, dd, M, MM, yy, yyyy',
    ])
    expect(validateTemplate(withColumns(columns('dd/MM')))).toEqual([
      'date format "dd/MM" needs exactly one day (d, dd), month (M, MM) and year (yy, yyyy) token',
    ])
  })

  it('rejects unknown roles, repeated roles, repeated headers and missing headers', () => {
    expect(
      validateTemplate(
        withColumns([
          ...valid.columns,
          { role: 'balance', header: 'Balance' },
          { role: 'debit', header: 'Debit 2' },
          { role: 'ref', header: '  narration ' },
          { role: 'ref', header: '' },
          'oops',
        ])
      )
    ).toEqual([
      'columns[4] role "balance" is not one of date, narration, ref, debit, credit, amount',
      'columns[5] repeats role "debit"',
      'columns[6] repeats header "  narration "',
      'columns[7] repeats role "ref"',
      'columns[7] needs a header',
      'columns[8] must be an object',
    ])
  })

  it('rejects mixing amount with debit/credit and an empty crMarker', () => {
    expect(
      validateTemplate(withColumns([...valid.columns, { role: 'amount', header: 'Amount', crMarker: ' ' }]))
    ).toEqual([
      'columns[4] (amount) crMarker must be non-empty text',
      'columns use either one "amount" column or "debit"/"credit" columns, not both',
    ])
  })

  it('checks the debit marker', () => {
    const card = (amount: Record<string, unknown>) =>
      withColumns([
        { role: 'date', header: 'Date', format: 'dd/MM/yy' },
        { role: 'narration', header: 'Details' },
        { role: 'amount', header: 'Amount', ...amount },
      ])

    expect(validateTemplate(card({ crMarker: 'Cr.', drMarker: 'Dr.' }))).toEqual([])
    expect(validateTemplate(card({ drMarker: '' }))).toEqual(['columns[2] (amount) drMarker must be non-empty text'])
    expect(validateTemplate(card({ drMarker: 'cr' }))).toEqual([
      'columns[2] (amount) crMarker and drMarker must differ',
    ])
  })

  it('checks meta entries', () => {
    expect(validateTemplate({ ...valid, meta: 'x' })).toEqual(['meta must be a list'])
    expect(
      validateTemplate({
        ...valid,
        meta: [{ field: 'a', label: 'A' }, { field: 'a', label: 'B' }, { field: '', label: '' }, 7],
      })
    ).toEqual([
      'meta[1] repeats field "a"',
      'meta[2] needs a label',
      'meta[2] needs a field',
      'meta[3] must be an object',
    ])
  })
})
