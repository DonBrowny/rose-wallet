import { matchableReferenceNumber } from './matchable-reference-number'

describe('matchableReferenceNumber', () => {
  it('keeps a 12-digit reference', () => {
    expect(matchableReferenceNumber('412345678901')).toBe('412345678901')
  })

  it('keeps a reference that lost leading zeros to normalization', () => {
    expect(matchableReferenceNumber('0000012345678901')).toBe('12345678901')
    expect(matchableReferenceNumber('000123456789')).toBe('123456789')
  })

  it('drops references shorter than 9 digits', () => {
    expect(matchableReferenceNumber('0000000000001234')).toBeUndefined()
    expect(matchableReferenceNumber('12345678')).toBeUndefined()
  })

  it('drops references longer than 12 digits', () => {
    expect(matchableReferenceNumber('1234567890123')).toBeUndefined()
  })

  it('drops values that do not normalize', () => {
    expect(matchableReferenceNumber(undefined)).toBeUndefined()
    expect(matchableReferenceNumber('EXMPN24096000001')).toBeUndefined()
  })
})
