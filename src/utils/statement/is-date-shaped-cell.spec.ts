import { isDateShapedCell } from './is-date-shaped-cell'

describe('isDateShapedCell', () => {
  it.each(['02/04/24', ' 15-03-2024 ', '2024-04-02', '2.4.2024'])('accepts text %p', (value) => {
    expect(isDateShapedCell(value)).toBe(true)
  })

  it('accepts Dates and whole Excel serials in range', () => {
    expect(isDateShapedCell(new Date(2024, 3, 3))).toBe(true)
    expect(isDateShapedCell(45374)).toBe(true)
  })

  it.each([['02/04-24'], ['1,299.00'], ['Total'], [''], [null], [250], [45374.5], [new Date('nope')]])(
    'rejects %p',
    (value) => {
      expect(isDateShapedCell(value)).toBe(false)
    }
  )
})
