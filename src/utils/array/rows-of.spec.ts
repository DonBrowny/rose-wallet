import { rowsOf } from './rows-of'

describe('rowsOf', () => {
  it('splits a list into rows, the last one shorter', () => {
    expect(rowsOf([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2, 3], [4, 5, 6], [7]])
  })

  it('gives no rows for an empty list', () => {
    expect(rowsOf([], 3)).toEqual([])
  })
})
