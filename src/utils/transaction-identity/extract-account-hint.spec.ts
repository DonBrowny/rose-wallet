import { extractAccountHint } from './extract-account-hint'

// Synthetic values only. SMS corpus coverage lives in sms-extraction-corpus.spec.ts.

describe('extractAccountHint', () => {
  it.each([
    ['A/c XX1234', 'debited from A/c XX1234 on 01-02-24'],
    ['A/c **1234', 'from HDFC Bank A/c **1234 on 03-09-23'],
    ['A/C *1234', 'From HDFC Bank A/C *1234 To SAMPLE'],
    ['a/c no. XXXXXX1234', 'credited to a/c no. XXXXXX1234 on 12-06-19'],
    ['A/c No:XX1234', 'A/c No:XX1234 debited'],
    ['Acct XX1234', 'ICICI Bank Acct XX1234 debited'],
    ['Account ...1234', 'Account ...1234 credited'],
    ['Card XX1234', 'spent on ICICI Bank Card XX1234 on 13-Oct-23'],
    ['Card ending 1234', 'Debit Card ending 1234 for Rs.141.00'],
    ['Card ending with 1234', 'Card ending with 1234 used'],
    ['Bank XX1234', 'debited from HDFC Bank XX1234 on 03-FEB-23'],
  ])('reads "%s"', (_form, text) => {
    expect(extractAccountHint(text)).toBe('1234')
  })

  it('keeps only the last 4 digits of a long account number', () => {
    expect(extractAccountHint('A/c **********1234 to SAMPLE')).toBe('1234')
    expect(extractAccountHint('Loan A/c 000099991234 is due')).toBe('1234')
  })

  it('returns 3 digits when the bank shows 3', () => {
    expect(extractAccountHint('Acct XX123 debited')).toBe('123')
  })

  it('takes the first account when the text names two', () => {
    expect(extractAccountHint('debited from a/c **1234 on 18-05-19 to a/c **9876')).toBe('1234')
  })

  it('does not read a masked mobile number or a masked ref as an account', () => {
    expect(extractAccountHint('by A/c linked to mobile no XX5432 (IMPS Ref No. 412345678901)')).toBeUndefined()
    expect(extractAccountHint('Ref No.XXXX5432 NEVER share OTP')).toBeUndefined()
  })

  it('does not read an unmasked number after a bank name', () => {
    expect(extractAccountHint('HDFC Bank 18002662 helpline')).toBeUndefined()
  })

  it('does not read an amount after a cue', () => {
    expect(extractAccountHint('Card 1500.00 charged')).toBeUndefined()
  })

  it('does not read numbers without a cue', () => {
    expect(extractAccountHint('SMS BLOCK DC 4321 to 5432109876')).toBeUndefined()
    expect(extractAccountHint('POS 4160XXXXXXXX1234 SAMPLE FUEL STN')).toBeUndefined()
  })

  it('returns nothing for SBI narrations: the 13-digit number is not an account', () => {
    expect(
      extractAccountHint(
        'WDL TFR UPI/DR/412345678902/SUNRISE DA/UTIB/gpay-12345/NO R 0000012345678 AT 00001 SAMPLE NAGAR'
      )
    ).toBeUndefined()
    expect(
      extractAccountHint('DEP TFR UPI/CR/412345678903/ASHA STO/SBIN/ashast0123/UPI 0000012345678 AT 00001 SAMPLE NAGAR')
    ).toBeUndefined()
  })

  it('returns nothing for empty input', () => {
    expect(extractAccountHint('')).toBeUndefined()
    expect(extractAccountHint(null)).toBeUndefined()
  })
})
