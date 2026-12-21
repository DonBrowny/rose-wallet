import { formatAccount } from './format-account'

describe('formatAccount', () => {
  it('joins the bank and the masked digits', () => {
    expect(formatAccount('HDFC', '4412')).toBe('HDFC · XX4412')
  })

  it('gives what is known when one part is missing', () => {
    expect(formatAccount('ICICI', null)).toBe('ICICI')
    expect(formatAccount(undefined, '9876')).toBe('XX9876')
    expect(formatAccount(' ', ' 9876 ')).toBe('XX9876')
  })

  it('is null when nothing is known', () => {
    expect(formatAccount(null, null)).toBeNull()
    expect(formatAccount('', '  ')).toBeNull()
  })
})
