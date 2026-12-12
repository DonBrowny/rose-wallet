import { splitAmount } from './split-amount'

describe('splitAmount', () => {
  it('treats a plain positive value as a debit', () => {
    expect(splitAmount('1,299.00')).toEqual({ amount: 1299, type: 'debit' })
    expect(splitAmount(649)).toEqual({ amount: 649, type: 'debit' })
  })

  it('treats a value ending in the default CR marker as a credit, in any case', () => {
    expect(splitAmount('5,000.00 CR')).toEqual({ amount: 5000, type: 'credit' })
    expect(splitAmount('5000.00cr')).toEqual({ amount: 5000, type: 'credit' })
  })

  it('strips a custom marker with punctuation before parsing', () => {
    expect(splitAmount('5,000.00 Cr.', 'Cr.')).toEqual({ amount: 5000, type: 'credit' })
    expect(splitAmount('5,000.00 Cr.')).toBeNull()
  })

  it('treats a negative value as a credit', () => {
    expect(splitAmount('-299.00')).toEqual({ amount: 299, type: 'credit' })
    expect(splitAmount(-20)).toEqual({ amount: 20, type: 'credit' })
  })

  it('keeps zero amounts, as a credit only with the marker', () => {
    expect(splitAmount('0.00')).toEqual({ amount: 0, type: 'debit' })
    expect(splitAmount(0)).toEqual({ amount: 0, type: 'debit' })
    expect(splitAmount('0.00 Cr.', 'Cr.')).toEqual({ amount: 0, type: 'credit' })
  })

  it('returns null for blanks and non-amounts', () => {
    expect(splitAmount(null)).toBeNull()
    expect(splitAmount('')).toBeNull()
    expect(splitAmount('CR')).toBeNull()
    expect(splitAmount('Total')).toBeNull()
  })
})
