import { normalizeUtr } from './normalize-utr'

describe('normalizeUtr', () => {
  it('keeps NEFT UTR shapes and upper-cases them', () => {
    expect(normalizeUtr('EXMPN24096000001')).toBe('EXMPN24096000001')
    expect(normalizeUtr(' exmp424123456789 ')).toBe('EXMP424123456789')
    expect(normalizeUtr('EX24123456789012')).toBe('EX24123456789012')
    expect(normalizeUtr('IN1ON2309290B8F6')).toBe('IN1ON2309290B8F6')
  })

  it('keeps a 22-character RTGS UTR', () => {
    expect(normalizeUtr('EXMPR52024052400123456')).toBe('EXMPR52024052400123456')
  })

  it('drops plain numbers, so UPI refs and account numbers are never read as a UTR', () => {
    expect(normalizeUtr('0000400212345678')).toBeUndefined()
    expect(normalizeUtr('1234567890123')).toBeUndefined()
  })

  it('drops IFSC codes, names and other short or letter-heavy tokens', () => {
    expect(normalizeUtr('EXMP0000002')).toBeUndefined()
    expect(normalizeUtr('SAMPLEPAYROLLLTDX')).toBeUndefined()
    expect(normalizeUtr('ABCDEFGHIJKL1234')).toBeUndefined()
    expect(normalizeUtr('X412345678901')).toBeUndefined()
  })

  it('drops tokens that are too long or start with a digit', () => {
    expect(normalizeUtr('EXMPR520240524001234567')).toBeUndefined()
    expect(normalizeUtr('4EXMPN2409600000')).toBeUndefined()
  })

  it('returns undefined for missing values', () => {
    expect(normalizeUtr(undefined)).toBeUndefined()
    expect(normalizeUtr(null)).toBeUndefined()
    expect(normalizeUtr('')).toBeUndefined()
  })
})
