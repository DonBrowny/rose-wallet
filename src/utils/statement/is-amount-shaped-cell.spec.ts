import { isAmountShapedCell } from './is-amount-shaped-cell'

describe('isAmountShapedCell', () => {
  it.each([[250], ['1,500.00'], ['1,299.00 Dr.'], ['5,000.00 Cr.'], ['500CR'], ['₹ 99'], ['-299.00']])(
    'accepts %p',
    (value) => {
      expect(isAmountShapedCell(value)).toBe(true)
    }
  )

  it.each([['Debit'], ['02/04/24'], ['********'], [''], [null], [true]])('rejects %p', (value) => {
    expect(isAmountShapedCell(value)).toBe(false)
  })
})
