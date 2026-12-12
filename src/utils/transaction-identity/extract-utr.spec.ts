import { extractUtr } from './extract-utr'

describe('extractUtr', () => {
  it('reads the SBI statement shape', () => {
    expect(
      extractUtr('DEP TFR NEFT*EXMP0001234*EXMPN24096000001*SAMPLE PERSON 0000012345678 AT 00001 SAMPLE NAGAR')
    ).toBe('EXMPN24096000001')
  })

  it('reads the HDFC statement shapes', () => {
    expect(extractUtr('NEFT CR-EXMP0000002-SAMPLE PAYROLL LTD-SAMPLE PERSON-EXMPN412345678907')).toBe(
      'EXMPN412345678907'
    )
    expect(extractUtr('NEFT DR-EXMP0001234-SAMPLE PERSON-NETBANK, MUM-EXMPN24096000001-OWNACCOUNTTRANSFR')).toBe(
      'EXMPN24096000001'
    )
  })

  it('reads the HDFC NEFT and RTGS SMS shapes', () => {
    expect(
      extractUtr(
        'Update! INR 1,000.00 deposited in HDFC Bank A/c XX5432 on 29-SEP-23 for NEFT Cr-EXMP0036001-SAMPLE LTD-Sample Person-IN1ON2309290B8F6.Avl bal INR 1,000.00'
      )
    ).toBe('IN1ON2309290B8F6')
    expect(extractUtr('RTGS Money Deposited~INR 4,000.00~To Ravi~Txn No: EXMPR54321098765432109~On 01-09-2025')).toBe(
      'EXMPR54321098765432109'
    )
  })

  it('ignores texts that do not mention NEFT or RTGS', () => {
    expect(extractUtr('UPI/DR/412345678901/SAMPLE/EXMPN24096000001')).toBeUndefined()
    expect(extractUtr('IMPS-412345678901-SAMPLE PERSON-EXMP-XXXXXXXX1234')).toBeUndefined()
  })

  it('returns nothing when there is no UTR', () => {
    expect(extractUtr('BY TRANSFER-NEFT*EXMP0000003*SAMPLE REFUND')).toBeUndefined()
    expect(extractUtr(undefined)).toBeUndefined()
  })

  it('returns nothing for conflicting candidates', () => {
    expect(extractUtr('NEFT CR-EXMPN24096000001-EXMPN24096000002')).toBeUndefined()
  })
})
