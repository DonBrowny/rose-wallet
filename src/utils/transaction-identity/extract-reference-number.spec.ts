import { extractReferenceNumber } from './extract-reference-number'

// Synthetic values only. SMS corpus coverage lives in sms-extraction-corpus.spec.ts.

describe('extractReferenceNumber', () => {
  describe('statement narrations', () => {
    it('reads the slash format (SBI debit and credit)', () => {
      expect(
        extractReferenceNumber(
          'WDL TFR UPI/DR/412345678902/SUNRISE DA/UTIB/gpay-12345/NO R 0000012345678 AT 00001 SAMPLE NAGAR'
        )
      ).toBe('412345678902')
      expect(
        extractReferenceNumber(
          'DEP TFR UPI/CR/412345678903/ASHA STO/SBIN/ashast0123/UPI 0000012345678 AT 00001 SAMPLE NAGAR'
        )
      ).toBe('412345678903')
    })

    it('reads the slash format without a direction segment', () => {
      expect(extractReferenceNumber('UPI/412345678904/SAMPLE MART/sample@okexample/Payment')).toBe('412345678904')
    })

    it('reads the SBI refund slash format', () => {
      expect(extractReferenceNumber('DEP TFR UPI/REF/412345678905/CR 0000012345678 AT 00001 SAMPLE NAGAR')).toBe(
        '412345678905'
      )
    })

    it('reads the IMPS dash format', () => {
      expect(extractReferenceNumber('IMPS-412345678906-SAMPLE USER-EXMP-XXXXXXXX1234-RENT TRANSFER')).toBe(
        '412345678906'
      )
    })

    it('does not take an NEFT UTR that ends in 12 digits', () => {
      expect(extractReferenceNumber('NEFT CR-EXMP0000002-SAMPLE PAYROLL LTD-EXMPN412345678907')).toBeUndefined()
    })

    it('reads the dash format, anchored on the IFSC', () => {
      expect(extractReferenceNumber('UPI-ASHA STORES-ASHASTORES@OKEXAMPLE-EXMP0000001-400212345678-UPI')).toBe(
        '400212345678'
      )
    })

    it('returns nothing for an ATM withdrawal with only a short number and a location', () => {
      expect(extractReferenceNumber('ATM WDL ATM CASH 4321 SAMPLE NAGAR')).toBeUndefined()
    })

    it('returns nothing for NEFT and POS narrations', () => {
      expect(extractReferenceNumber('BY TRANSFER-NEFT*EXMP0000003*SAMPLE REFUND')).toBeUndefined()
      expect(extractReferenceNumber('NEFT CR-EXMP0000002-SAMPLE PAYROLL LTD-APRIL SALARY')).toBeUndefined()
      expect(extractReferenceNumber('POS 4160XXXXXXXX1234 SAMPLE FUEL STN')).toBeUndefined()
    })

    it('does not take a dash-format 12-digit field without an IFSC before it', () => {
      expect(extractReferenceNumber('UPI-SAMPLE MART-400212345678-UPI')).toBeUndefined()
    })
  })

  describe('SMS cues', () => {
    it.each([
      ['UPI Ref No', 'debited (UPI Ref No 412345678901). Not you?'],
      ['UPI Ref No.', 'debited (UPI Ref No. 412345678901).'],
      ['UPI:', 'to sample UPI: 412345678901 Not you?'],
      ['UPI', 'from VPA sample@axl (UPI 412345678901)'],
      ['Ref No', 'transfer from SAMPLE Ref No 412345678901 -SBI'],
      ['Ref', 'To SAMPLE On 14-02 Ref 412345678901 Not You?'],
      ['Refno', 'trf to Mr Sample Refno 412345678901. If not u?'],
      ['IMPS Ref No.', '(IMPS Ref No. 412345678901) Available bal'],
      ['RRN', 'Paid Rs 100 at SAMPLE. RRN: 412345678901'],
      ['UTR', 'NEFT received. UTR No. 412345678901'],
      ['Txn ID', 'Payment done. Txn ID 412345678901.'],
      ['Ref#', 'Rs 100 debited Ref#412345678901'],
    ])('reads the reference after "%s"', (_cue, text) => {
      expect(extractReferenceNumber(text)).toBe('412345678901')
    })

    it('agrees with itself when the same reference appears twice', () => {
      expect(extractReferenceNumber('UPI/DR/412345678901/SAMPLE (UPI Ref No 412345678901)')).toBe('412345678901')
    })

    it('returns nothing when two different references appear', () => {
      expect(extractReferenceNumber('Ref 412345678901 reversed, new Ref 412345678902')).toBeUndefined()
    })
  })

  describe('negative cases', () => {
    it('does not return phone numbers', () => {
      expect(extractReferenceNumber('Not you? Call 54321098765 / SMS BLOCK UPI to 5432109876')).toBeUndefined()
      expect(extractReferenceNumber('Call 919876543210 for help')).toBeUndefined()
    })

    it('does not return amounts or dates', () => {
      expect(extractReferenceNumber('Rs.4,000,000.00 debited on 2024-01-31:17:24:52')).toBeUndefined()
      expect(extractReferenceNumber('Avl bal: 1269999.05')).toBeUndefined()
    })

    it('does not return OTPs or masked numbers after a ref cue', () => {
      expect(extractReferenceNumber('892 is your OTP. Ref No.XXXX5432 NEVER share OTP')).toBeUndefined()
      expect(extractReferenceNumber('Your OTP is 412345. Ref 412345')).toBeUndefined()
    })

    it('does not return an uncued 12-digit number', () => {
      expect(extractReferenceNumber('Info: EMI 30754321 Chq S54321098765 543210987654.')).toBeUndefined()
    })

    it('does not cut a reference out of a longer digit run', () => {
      expect(extractReferenceNumber('Ref 0000012345678')).toBeUndefined()
      expect(extractReferenceNumber('UPI/DR/4123456789012/SAMPLE')).toBeUndefined()
    })

    it('returns nothing for empty input', () => {
      expect(extractReferenceNumber('')).toBeUndefined()
      expect(extractReferenceNumber(null)).toBeUndefined()
      expect(extractReferenceNumber(undefined)).toBeUndefined()
    })
  })
})
