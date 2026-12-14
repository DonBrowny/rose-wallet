import { bankFromSender } from './bank-from-sender'

describe('bankFromSender', () => {
  it('reads the bank from the sender header', () => {
    expect(bankFromSender('VM-HDFCBK-S')).toBe('HDFC')
    expect(bankFromSender('JD-SBIUPI-S')).toBe('SBI')
    expect(bankFromSender('AD-ICICIT')).toBe('ICICI')
    expect(bankFromSender('AD-EXMPBK-S')).toBeUndefined()
    expect(bankFromSender('+910000000000')).toBeUndefined()
  })
})
