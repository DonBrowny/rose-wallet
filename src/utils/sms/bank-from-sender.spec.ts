import { bankFromSender } from './bank-from-sender'

describe('bankFromSender', () => {
  it('reads the bank from the sender header', () => {
    expect(bankFromSender('VM-HDFCBK-S')).toBe('HDFC')
    expect(bankFromSender('JD-SBIUPI-S')).toBe('SBI')
    expect(bankFromSender('AD-ICICIT')).toBe('ICICI')
    expect(bankFromSender('AD-EXMPBK-S')).toBeUndefined()
    expect(bankFromSender('+910000000000')).toBeUndefined()
  })

  // #280: the filter passes codes of 3 to 9 characters, with or without a suffix.
  it('reads the part after the first hyphen, whatever its length', () => {
    expect(bankFromSender('VM-HDFC')).toBe('HDFC')
    expect(bankFromSender('AD-SBI-T')).toBe('SBI')
    expect(bankFromSender('JD-ICICIBANK-S')).toBe('ICICI')
    expect(bankFromSender('JD-KOTAKBANK')).toBe('KOTAK')
    expect(bankFromSender('AX-AXISBK')).toBe('AXIS')
    expect(bankFromSender('AD-AXIOF-S')).toBeUndefined()
  })
})
