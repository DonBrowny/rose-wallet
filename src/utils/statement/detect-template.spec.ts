import { defaultTemplates } from './default-templates'
import { detectTemplate } from './detect-template'
import { hdfcSavingsRows, iciciCreditCardRows, sbiSavingsRows } from './fixtures/statement-fixtures'
import type { StatementTemplate } from './types'

const userHdfc: StatementTemplate = {
  id: 'user-hdfc',
  name: 'My HDFC',
  bank: 'HDFC',
  columns: [
    { role: 'date', header: 'Value Dt', format: 'dd/MM/yy' },
    { role: 'narration', header: 'Narration' },
    { role: 'debit', header: 'Withdrawal Amt.' },
  ],
}

describe('detectTemplate', () => {
  it.each([
    ['hdfc-savings', hdfcSavingsRows, 6],
    ['sbi-savings', sbiSavingsRows, 4],
    ['icici-credit-card', iciciCreditCardRows, 3],
  ])('picks %s for its statement', (id, rows, headerRowIndex) => {
    const detection = detectTemplate(rows, defaultTemplates)

    expect(detection.kind).toBe('match')
    if (detection.kind !== 'match') return
    expect(detection.match.template.id).toBe(id)
    expect(detection.match.headerRowIndex).toBe(headerRowIndex)
  })

  it('reports several matches in the order given', () => {
    const detection = detectTemplate(hdfcSavingsRows, [userHdfc, ...defaultTemplates])

    expect(detection).toEqual({
      kind: 'several',
      matches: [
        { template: userHdfc, headerRowIndex: 6 },
        { template: defaultTemplates[0], headerRowIndex: 6 },
      ],
    })
  })

  it('skips invalid templates', () => {
    const broken = { ...userHdfc, columns: userHdfc.columns.filter((column) => column.role !== 'date') }

    expect(detectTemplate(hdfcSavingsRows, [broken, ...defaultTemplates])).toMatchObject({
      kind: 'match',
      match: { template: { id: 'hdfc-savings' } },
    })
  })

  it('reports none with the closest template and its row when a header was renamed', () => {
    const renamed = hdfcSavingsRows.map((row) => row.map((cell) => (cell === 'Narration' ? 'Description' : cell)))

    expect(detectTemplate(renamed, defaultTemplates)).toEqual({
      kind: 'none',
      closest: {
        template: defaultTemplates[0],
        candidate: {
          rowIndex: 6,
          matched: 4,
          total: 5,
          cells: [
            'Date',
            'Description',
            'Chq./Ref.No.',
            'Value Dt',
            'Withdrawal Amt.',
            'Deposit Amt.',
            'Closing Balance',
          ],
        },
      },
    })
  })

  it('prefers the larger share of headers, then more headers, then the earlier template', () => {
    const rows = [['Date', 'Details', 'Debit', 'Something']]
    const twoOfThree: StatementTemplate = {
      id: 'two-of-three',
      name: 'x',
      bank: 'x',
      columns: [
        { role: 'date', header: 'Date', format: 'dd/MM/yy' },
        { role: 'narration', header: 'Details' },
        { role: 'amount', header: 'Amount' },
      ],
    }
    const sameShare = { ...twoOfThree, id: 'same-share' }

    // SBI holds 3 of 4 headers (Date, Details, Debit), more than 2 of 3
    const detection = detectTemplate(rows, [twoOfThree, sameShare, ...defaultTemplates])
    expect(detection).toMatchObject({ kind: 'none', closest: { template: { id: 'sbi-savings' } } })

    expect(detectTemplate(rows, [twoOfThree, sameShare])).toMatchObject({
      kind: 'none',
      closest: { template: { id: 'two-of-three' } },
    })

    // 1 of 2 and 2 of 4 are the same share; 2 headers beat 1
    const oneOfTwo: StatementTemplate = {
      ...twoOfThree,
      id: 'one-of-two',
      columns: [twoOfThree.columns[0], { role: 'debit', header: 'Withdrawal' }],
    }
    const twoOfFour: StatementTemplate = {
      ...twoOfThree,
      id: 'two-of-four',
      columns: [...twoOfThree.columns.slice(0, 2), { role: 'debit', header: 'Out' }, { role: 'credit', header: 'In' }],
    }
    expect(detectTemplate(rows, [oneOfTwo, twoOfFour])).toMatchObject({
      kind: 'none',
      closest: { template: { id: 'two-of-four' } },
    })
  })

  it('reports none without a closest template when no row holds any header', () => {
    expect(detectTemplate([['foo'], []], defaultTemplates)).toEqual({ kind: 'none', closest: null })
    expect(detectTemplate(hdfcSavingsRows, [])).toEqual({ kind: 'none', closest: null })
  })
})
