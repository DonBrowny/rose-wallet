import { findClosestHeaderRow } from './find-closest-header-row'
import type { StatementColumn } from './types'

const columns: StatementColumn[] = [
  { role: 'date', header: 'Date', format: 'dd/MM/yy' },
  { role: 'narration', header: 'Narration' },
  { role: 'debit', header: 'Debit' },
]

describe('findClosestHeaderRow', () => {
  it('returns the row matching the most headers, with its non-empty cells', () => {
    expect(
      findClosestHeaderRow(
        [
          ['Date', 'x'],
          [' Date ', null, 'Narration', '', 'Withdrawal', 42],
          ['Date', 'Narration'],
        ],
        columns
      )
    ).toEqual({ rowIndex: 1, matched: 2, total: 3, cells: ['Date', 'Narration', 'Withdrawal', '42'] })
  })

  it('returns null when no row matches any header', () => {
    expect(findClosestHeaderRow([['foo'], []], columns)).toBeNull()
  })
})
