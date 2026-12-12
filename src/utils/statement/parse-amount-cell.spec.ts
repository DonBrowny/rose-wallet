import { parseAmountCell } from './parse-amount-cell'

describe('parseAmountCell', () => {
  it('returns finite numbers as they are', () => {
    expect(parseAmountCell(250)).toBe(250)
    expect(parseAmountCell(-12.5)).toBe(-12.5)
    expect(parseAmountCell(0)).toBe(0)
    expect(parseAmountCell(Number.POSITIVE_INFINITY)).toBeNull()
  })

  it('reads text with comma grouping', () => {
    expect(parseAmountCell('1,500.00')).toBe(1500)
    expect(parseAmountCell('1,23,456.78')).toBe(123456.78)
    expect(parseAmountCell(' 99 ')).toBe(99)
  })

  it('strips currency symbols', () => {
    expect(parseAmountCell('₹1,250.50')).toBe(1250.5)
    expect(parseAmountCell('Rs. 500')).toBe(500)
    expect(parseAmountCell('Rs.500')).toBe(500)
    expect(parseAmountCell('INR 75.00')).toBe(75)
    expect(parseAmountCell('75.00 INR')).toBe(75)
    expect(parseAmountCell('-₹40')).toBe(-40)
    expect(parseAmountCell('₹-40')).toBe(-40)
  })

  it('rejects blanks and text that is not an amount', () => {
    expect(parseAmountCell(null)).toBeNull()
    expect(parseAmountCell(undefined)).toBeNull()
    expect(parseAmountCell('')).toBeNull()
    expect(parseAmountCell('-')).toBeNull()
    expect(parseAmountCell('N/A')).toBeNull()
    expect(parseAmountCell('12abc')).toBeNull()
    expect(parseAmountCell('1.2.3')).toBeNull()
    expect(parseAmountCell(true)).toBeNull()
    expect(parseAmountCell(new Date())).toBeNull()
  })
})
