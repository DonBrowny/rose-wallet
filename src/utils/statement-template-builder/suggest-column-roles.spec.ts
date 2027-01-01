import { defaultTemplates } from '@/utils/statement/default-templates'
import type { StatementColumn, StatementTemplate } from '@/utils/statement/types'
import { knownHeadings, NO_KNOWN_HEADINGS, type KnownHeadings } from './known-headings'
import { suggestColumnRoles as suggestWith } from './suggest-column-roles'

function template(id: string, columns: StatementColumn[]): StatementTemplate {
  return { id, name: `Template ${id}`, bank: 'Sample Bank', columns }
}

const BUILT_IN = knownHeadings([], defaultTemplates)

describe.each<[string, KnownHeadings]>([
  ['no known headings', NO_KNOWN_HEADINGS],
  ['the built-in headings', BUILT_IN],
])('suggestColumnRoles with %s', (_, known) => {
  const suggestColumnRoles = (row: Parameters<typeof suggestWith>[0]) => suggestWith(row, known)

  it('reads a savings account header with debit and credit columns', () => {
    expect(
      suggestColumnRoles([
        'Date',
        'Narration',
        'Chq./Ref.No.',
        'Value Dt',
        'Withdrawal Amt.',
        'Deposit Amt.',
        'Closing Balance',
      ])
    ).toEqual({ date: 0, narration: 1, ref: 2, debit: 4, credit: 5 })
  })

  it('reads a card header with one amount column', () => {
    expect(suggestColumnRoles(['Sr.No.', 'Transaction Date', 'Details', 'Amount (INR)', 'Reward Points'])).toEqual({
      date: 1,
      narration: 2,
      amount: 3,
    })
  })

  it('gives a role to the first column that names it', () => {
    expect(suggestColumnRoles(['Txn Date', 'Value Date', 'Description', 'Debit', 'Credit'])).toEqual({
      date: 0,
      narration: 2,
      debit: 3,
      credit: 4,
    })
  })

  it('prefers debit and credit columns over an amount column', () => {
    expect(suggestColumnRoles(['Date', 'Particulars', 'Amount', 'Debit', 'Credit'])).toEqual({
      date: 0,
      narration: 1,
      debit: 3,
      credit: 4,
    })
  })

  it('leaves a direction column and blank or unknown cells alone', () => {
    expect(suggestColumnRoles(['Date', null, 'Remarks', 'Transaction Amount', 'Dr/Cr', 'Balance'])).toEqual({
      date: 0,
      narration: 2,
      amount: 3,
    })
  })
})

describe('suggestColumnRoles with the headings of templates (#286)', () => {
  const payee = template('1', [
    { role: 'date', header: 'Posted On', format: 'dd/MM/yyyy' },
    { role: 'narration', header: 'Payee' },
    { role: 'debit', header: 'Paid out' },
    { role: 'credit', header: 'Money in' },
  ])

  it('gives a heading no fixed word knows the role it has in a template', () => {
    expect(suggestWith(['Posted On', 'Payee', 'Paid out', 'Money in', 'Balance'], knownHeadings([payee], []))).toEqual({
      date: 0,
      narration: 1,
      debit: 2,
      credit: 3,
    })
  })

  it('compares headings whole, as normalizeLabel writes them', () => {
    const known = knownHeadings([payee], [])
    expect(suggestWith(['  POSTED   on ', 'payee'], known)).toEqual({ date: 0, narration: 1 })
    // Only a part of a known heading, or more than it, says nothing
    expect(suggestWith(['Paid out (INR)', 'Money', 'Payee name'], known)).toEqual({})
  })

  it("marks the user's Value Date as the date, although Date is a built-in heading", () => {
    const own = template('1', [
      { role: 'date', header: 'Value Date', format: 'dd/MM/yyyy' },
      { role: 'narration', header: 'Narration' },
      { role: 'amount', header: 'Amount' },
    ])
    expect(suggestWith(['Date', 'Value Date', 'Narration', 'Amount'], knownHeadings([own], defaultTemplates))).toEqual({
      date: 1,
      narration: 2,
      amount: 3,
    })
  })

  it('takes a built-in heading before the fixed words', () => {
    // Both are fixed narration words: the built-in heading wins over the column that comes first
    const builtIn = template('b', [{ role: 'narration', header: 'Txn Remarks' }])
    expect(suggestWith(['Details', 'Txn Remarks'], knownHeadings([], [builtIn]))).toEqual({ narration: 1 })
  })

  it("takes the user's heading before a built-in one that gives it another role", () => {
    const own = template('1', [{ role: 'ref', header: 'Details' }])
    expect(suggestWith(['Date', 'Details', 'Particulars'], knownHeadings([own], defaultTemplates))).toEqual({
      date: 0,
      ref: 1,
      narration: 2,
    })
  })

  it("leaves a heading with two roles in two of the user's templates to the fixed words", () => {
    const first = template('1', [
      { role: 'narration', header: 'Info' },
      { role: 'credit', header: 'Remarks' },
    ])
    const second = template('2', [
      { role: 'ref', header: 'Info' },
      { role: 'narration', header: 'Remarks' },
    ])
    const known = knownHeadings([first, second], defaultTemplates)
    expect(known.own.get('info')).toBeNull()
    // "Info": no fixed word knows it. "Remarks": the fixed words make it the description
    expect(suggestWith(['Date', 'Info', 'Remarks'], known)).toEqual({ date: 0, narration: 2 })
  })

  it("keeps a heading two of the user's templates agree about", () => {
    const second = template('2', [{ role: 'narration', header: 'Payee' }])
    expect(knownHeadings([payee, second], []).own.get('payee')).toBe('narration')
  })

  it('still refuses Dr/Cr, which marks a direction and no amount', () => {
    expect(suggestWith(['Posted On', 'Payee', 'Amount', 'Dr/Cr'], knownHeadings([payee], defaultTemplates))).toEqual({
      date: 0,
      narration: 1,
      amount: 2,
    })
  })

  it('still prefers debit and credit columns over an amount column', () => {
    const card = template('2', [{ role: 'amount', header: 'Txn Value' }])
    expect(
      suggestWith(['Posted On', 'Payee', 'Txn Value', 'Paid out', 'Money in'], knownHeadings([payee, card], []))
    ).toEqual({ date: 0, narration: 1, debit: 3, credit: 4 })
  })

  it('skips columns with no heading in a template', () => {
    const blank = template('1', [{ role: 'narration', header: '  ' }])
    expect(knownHeadings([blank], []).own.size).toBe(0)
  })
})
