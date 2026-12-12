import { accountHintsMatch } from './account-hints-match'

describe('accountHintsMatch', () => {
  it('matches equal hints', () => {
    expect(accountHintsMatch('1234', '1234')).toBe(true)
  })

  it('matches a 3-digit hint against the 4-digit hint it ends', () => {
    expect(accountHintsMatch('234', '1234')).toBe(true)
    expect(accountHintsMatch('1234', '234')).toBe(true)
  })

  it('compares a full account number by its last digits', () => {
    expect(accountHintsMatch('00000099991234', '1234')).toBe(true)
    expect(accountHintsMatch('XXXX1234', '234')).toBe(true)
  })

  it('does not match different hints', () => {
    expect(accountHintsMatch('1234', '1235')).toBe(false)
    expect(accountHintsMatch('123', '1234')).toBe(false)
  })

  it('does not match hints shorter than 3 digits', () => {
    expect(accountHintsMatch('34', '1234')).toBe(false)
  })

  it('does not match when a hint is missing', () => {
    expect(accountHintsMatch(undefined, '1234')).toBe(false)
    expect(accountHintsMatch('1234', null)).toBe(false)
    expect(accountHintsMatch('', '')).toBe(false)
  })
})
