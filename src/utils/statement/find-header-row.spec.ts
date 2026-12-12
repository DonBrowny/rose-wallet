import { findHeaderRow } from './find-header-row'
import type { StatementColumn } from './types'

const columns: StatementColumn[] = [
  { role: 'date', header: 'Txn Date', format: 'dd/MM/yy' },
  { role: 'narration', header: 'Narration' },
  { role: 'debit', header: 'Withdrawal Amt.' },
]

describe('findHeaderRow', () => {
  it('returns the first row with every header and the column of each role', () => {
    expect(
      findHeaderRow(
        [['Statement'], ['Sr', ' TXN   date ', 'NARRATION', 'Value Dt', 'withdrawal amt.'], ['Txn Date', 'Narration']],
        columns
      )
    ).toEqual({ rowIndex: 1, columnIndex: { date: 1, narration: 2, debit: 4 } })
  })

  it('needs every header in the same row', () => {
    expect(findHeaderRow([['Txn Date', 'Narration'], ['Withdrawal Amt.']], columns)).toBeNull()
  })

  it('tolerates empty and sparse rows', () => {
    const sparse: (string | undefined)[] = []
    sparse[3] = 'Txn Date'
    sparse[5] = 'Narration'
    sparse[6] = 'Withdrawal Amt.'

    expect(findHeaderRow([[], sparse], columns)).toEqual({
      rowIndex: 1,
      columnIndex: { date: 3, narration: 5, debit: 6 },
    })
  })

  it('stops looking after 100 rows', () => {
    const rows = Array.from({ length: 100 }, () => ['filler'])
    rows.push(['Txn Date', 'Narration', 'Withdrawal Amt.'])

    expect(findHeaderRow(rows, columns)).toBeNull()
  })
})
