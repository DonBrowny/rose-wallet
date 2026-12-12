import { normalizeLabel } from './normalize-label'

describe('normalizeLabel', () => {
  it('trims, collapses whitespace and lowercases', () => {
    expect(normalizeLabel('  Withdrawal \n  Amt. ')).toBe('withdrawal amt.')
  })

  it('turns blanks into empty text and numbers into text', () => {
    expect(normalizeLabel(null)).toBe('')
    expect(normalizeLabel(undefined)).toBe('')
    expect(normalizeLabel(12)).toBe('12')
  })
})
