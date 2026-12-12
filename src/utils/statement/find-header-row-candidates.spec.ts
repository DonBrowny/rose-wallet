import { findHeaderRowCandidates } from './find-header-row-candidates'
import { hdfcSavingsRows, iciciCreditCardRows, sbiSavingsRows } from './fixtures/statement-fixtures'

describe('findHeaderRowCandidates', () => {
  it('ranks the transaction table header above a summary table', () => {
    expect(findHeaderRowCandidates(hdfcSavingsRows)).toEqual([
      {
        rowIndex: 6,
        cells: ['Date', 'Narration', 'Chq./Ref.No.', 'Value Dt', 'Withdrawal Amt.', 'Deposit Amt.', 'Closing Balance'],
        dataRowCount: 3,
      },
      // "Opening Balance | Dr Count | ...": its number row has a serial-range value, so it counts once
      {
        rowIndex: 14,
        cells: ['Opening Balance', 'Dr Count', 'Cr Count', 'Debits', 'Credits', 'Closing Bal'],
        dataRowCount: 1,
      },
    ])
  })

  it('finds the SBI header past "Label : value" rows', () => {
    expect(findHeaderRowCandidates(sbiSavingsRows)).toEqual([
      { rowIndex: 4, cells: ['Date', 'Details', 'Ref No/Cheque No', 'Debit', 'Credit', 'Balance'], dataRowCount: 2 },
    ])
  })

  it('finds the ICICI header with Dr./Cr. amounts and a serial date', () => {
    expect(findHeaderRowCandidates(iciciCreditCardRows)).toEqual([
      {
        rowIndex: 3,
        cells: ['Sr.No.', 'Transaction Date', 'Details', 'Amount (INR)', 'Reward Points'],
        dataRowCount: 4,
      },
    ])
  })

  it('keeps blank header cells as empty strings, so cells line up with columns', () => {
    const header: (string | null | undefined)[] = []
    header[1] = 'Date'
    header[3] = 'Particulars'
    header[4] = 'Amount'

    expect(findHeaderRowCandidates([header, [null, '01/04/24', null, 'COFFEE', 120]])).toEqual([
      { rowIndex: 0, cells: ['', 'Date', '', 'Particulars', 'Amount'], dataRowCount: 1 },
    ])
  })

  it('needs data within three rows of the header', () => {
    const data = ['01/04/24', 'COFFEE', 120]

    expect(findHeaderRowCandidates([['Date', 'Particulars', 'Amount'], [], ['***'], [], data])).toHaveLength(1)
    expect(findHeaderRowCandidates([['Date', 'Particulars', 'Amount'], [], [], [], [], data])).toEqual([])
  })

  it('stops counting at the next header-like row', () => {
    const rows = [
      ['Date', 'Particulars', 'Amount'],
      ['01/04/24', 'COFFEE', 120],
      ['Date', 'Particulars', 'Amount'],
      ['02/04/24', 'TEA', 80],
      ['03/04/24', 'TEA', 80],
    ]

    expect(findHeaderRowCandidates(rows).map((c) => [c.rowIndex, c.dataRowCount])).toEqual([
      [2, 2],
      [0, 1],
    ])
  })

  it.each([
    ['two cells', ['Date', 'Amount']],
    ['a separator row', ['****', '****', '****']],
    ['a row with a number', ['Date', 'Particulars', 42]],
    ['a row with an amount in text', ['Date', 'Particulars', 'Rs. 500']],
  ])('does not treat %s as a header', (_label, header) => {
    expect(findHeaderRowCandidates([header, ['01/04/24', 'COFFEE', 120]])).toEqual([])
  })

  it('needs the date and the amount in different columns', () => {
    expect(
      findHeaderRowCandidates([
        ['Date', 'Particulars', 'Amount'],
        [45374, 'COFFEE', null],
      ])
    ).toEqual([])
  })
})
