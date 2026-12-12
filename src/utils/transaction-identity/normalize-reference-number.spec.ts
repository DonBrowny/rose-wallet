import { normalizeReferenceNumber } from './normalize-reference-number'

describe('normalizeReferenceNumber', () => {
  it('drops the zero padding of a ref column value', () => {
    expect(normalizeReferenceNumber('0000400212345678')).toBe('400212345678')
  })

  it('keeps a plain reference and trims surrounding whitespace', () => {
    expect(normalizeReferenceNumber('412345678901')).toBe('412345678901')
    expect(normalizeReferenceNumber(' 412345678901 ')).toBe('412345678901')
  })

  it('accepts numeric cells', () => {
    expect(normalizeReferenceNumber(412345678901)).toBe('412345678901')
  })

  it('returns undefined for all-zero, blank and missing values', () => {
    expect(normalizeReferenceNumber('0000000000000000')).toBeUndefined()
    expect(normalizeReferenceNumber('')).toBeUndefined()
    expect(normalizeReferenceNumber(null)).toBeUndefined()
    expect(normalizeReferenceNumber(undefined)).toBeUndefined()
  })

  it('returns undefined for values with letters instead of inventing digits', () => {
    expect(normalizeReferenceNumber('EXMPN24096000001')).toBeUndefined()
    expect(normalizeReferenceNumber('TRANSFER TO 0000000')).toBeUndefined()
    expect(normalizeReferenceNumber('XXXX5432')).toBeUndefined()
  })
})
