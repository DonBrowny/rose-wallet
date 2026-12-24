import { formatShortCurrency } from './format-short-currency'

/** The unit is held to its number by a space that never breaks. */
const text = (amount: number, withSymbol?: boolean) => formatShortCurrency(amount, withSymbol).replace(/\u00a0/g, ' ')

describe('formatShortCurrency', () => {
  it.each([
    ['K', 1000, '₹1.00 K'],
    ['K', 38420, '₹38.42 K'],
    ['K', 99999, '₹99.99 K'],
    ['L', 100000, '₹1.00 L'],
    ['L', 123456, '₹1.23 L'],
    ['L', 9999999, '₹99.99 L'],
    ['Cr', 10000000, '₹1.00 Cr'],
    ['Cr', 11111111, '₹1.11 Cr'],
    ['Cr', 999999999, '₹99.99 Cr'],
  ])('writes thousands, lakhs and crores with two decimals: %s, %d', (_, amount, short) => {
    expect(text(amount)).toBe(short)
  })

  it('is the whole amount below ₹1,000', () => {
    expect(text(0)).toBe('₹0')
    expect(text(999)).toBe('₹999')
    expect(text(250.4)).toBe('₹250')
  })

  it('rounds down, so it never says more than there is', () => {
    expect(text(1999.99)).toBe('₹1.99 K')
    expect(text(99999.99)).toBe('₹99.99 K')
    expect(text(9999999.99)).toBe('₹99.99 L')
    expect(text(12999)).toBe('₹12.99 K')
    expect(text(11199999)).toBe('₹1.11 Cr')
  })

  // A total is a sum of paise in floating point: it can come out a hair under the true amount.
  it.each([
    [26999999.999999996, '₹2.70 Cr'],
    [269999.99999999994, '₹2.70 L'],
    [-26999999.999999996, '-₹2.70 Cr'],
    // The unit is chosen by the true amount too.
    [9999999.999999998, '₹1.00 Cr'],
    [99999.99999999999, '₹1.00 L'],
    [999.9999999999999, '₹1.00 K'],
  ])('takes %d for the amount it stands for', (amount, short) => {
    expect(text(amount)).toBe(short)
  })

  // 1.15 × 100 is 114.99999999999999 in floating point.
  it.each([
    [1150, '₹1.15 K'],
    [115000, '₹1.15 L'],
    [11500000, '₹1.15 Cr'],
    [429000000, '₹42.90 Cr'],
  ])('keeps the last digit of %d', (amount, short) => {
    expect(text(amount)).toBe(short)
  })

  it('keeps the zeros at the end: ₹1.00 Cr may be a little more', () => {
    expect(text(40000)).toBe('₹40.00 K')
    expect(text(10040000)).toBe('₹1.00 Cr')
    expect(text(1250000)).toBe('₹12.50 L')
  })

  it('groups crores as the full amount does', () => {
    expect(text(123456789012)).toBe('₹12,345.67 Cr')
  })

  it('shortens a negative amount towards zero, with its sign in front', () => {
    expect(text(-11199999)).toBe('-₹1.11 Cr')
    expect(text(-9999999)).toBe('-₹99.99 L')
    expect(text(-250)).toBe('-₹250')
  })

  it('leaves the ₹ out where it is drawn apart', () => {
    expect(text(11111111, false)).toBe('1.11 Cr')
    expect(text(-11111111, false)).toBe('-1.11 Cr')
    expect(text(999, false)).toBe('999')
  })
})
