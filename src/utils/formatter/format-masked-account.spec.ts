import { formatMaskedAccount } from './format-masked-account'

describe('formatMaskedAccount', () => {
  it('masks all but the last digits', () => {
    expect(formatMaskedAccount('4321')).toBe('•••• 4321')
    expect(formatMaskedAccount(' 4321 ')).toBe('•••• 4321')
  })

  it('gives null without an account', () => {
    expect(formatMaskedAccount(null)).toBeNull()
    expect(formatMaskedAccount(undefined)).toBeNull()
    expect(formatMaskedAccount('  ')).toBeNull()
  })
})
