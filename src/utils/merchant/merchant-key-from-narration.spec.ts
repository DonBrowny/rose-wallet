import { ATM_CASH_KEY, merchantKeyFromNarration } from './merchant-key-from-narration'

// Every name, handle, reference and branch below is made up.
const SBI_DEBIT = 'WDL TFR UPI/DR/412345678902/SUNRISE DA/UTIB/gpay-12345/NO R 0000012345678 AT 00001 SAMPLE NAGAR'
const SBI_CREDIT = 'DEP TFR UPI/CR/412345678903/ASHA STO/SBIN/ashast0123/UPI 0000012345678 AT 00001 SAMPLE NAGAR'

describe('merchantKeyFromNarration', () => {
  describe('UPI slash format', () => {
    it('takes the payee name of an SBI debit', () => {
      expect(merchantKeyFromNarration(SBI_DEBIT)).toBe('sunrise da')
    })

    it('takes the payee name of an SBI credit', () => {
      expect(merchantKeyFromNarration(SBI_CREDIT)).toBe('asha sto')
    })

    it('keeps bank code, handle, remark, tail digits and branch out of the key', () => {
      for (const narration of [SBI_DEBIT, SBI_CREDIT]) {
        const key = merchantKeyFromNarration(narration) ?? ''
        for (const part of ['utib', 'sbin', 'gpay', 'no r', 'sample nagar']) {
          expect(key).not.toContain(part)
        }
        expect(key).not.toMatch(/\d/)
      }
    })

    it('reads a narration with a prefix before UPI', () => {
      expect(
        merchantKeyFromNarration('TO TRANSFER-UPI/DR/412345678901/ASHA STORES/EXMP/ashastores@okexample/UPI')
      ).toBe('asha stores')
    })

    it('reads a slash narration with no direction', () => {
      expect(merchantKeyFromNarration('UPI/412345678901/MOONBEAM CAFE/moonbeam@okexample/EXAMPLE BANK')).toBe(
        'moonbeam cafe'
      )
    })

    it('reads a slash narration with the name before the ref', () => {
      expect(merchantKeyFromNarration('UPI/MOONBEAM CAFE/412345678901/moonbeam@okexample')).toBe('moonbeam cafe')
    })

    it('removes digit runs and punctuation from the name', () => {
      expect(merchantKeyFromNarration('UPI/DR/412345678902/KITE.KETTLE 98765/UTIB/kite@okexample/UPI')).toBe(
        'kite kettle'
      )
    })

    it('keeps an M/S business name whole', () => {
      expect(
        merchantKeyFromNarration(
          'WDL TFR UPI/DR/412345678902/M/S.SUNRI/UTIB/gpay-12345/NO R 0000012345678 AT 00001 SAMPLE NAGAR'
        )
      ).toBe('sunri')
    })

    it('gives no key for an SBI refund row, not "ref" or the branch', () => {
      expect(merchantKeyFromNarration('DEP TFR UPI/REF/412345678904/NO 0000012345678 AT 00001 SAMPLE NAGAR')).toBeNull()
    })

    it('keeps short numbers that are part of the name', () => {
      expect(merchantKeyFromNarration('UPI/DR/412345678902/SHOP 24 SE/UTIB/gpay-12345/UPI')).toBe('shop 24 se')
    })
  })

  describe('UPI dash format', () => {
    it('takes the payee name', () => {
      expect(merchantKeyFromNarration('UPI-ASHA STORES-ASHASTORES@OKEXAMPLE-EXMP0000001-400212345678-UPI')).toBe(
        'asha stores'
      )
    })
  })

  describe('UPI handle fallback', () => {
    it('uses the handle when the name is a phone number', () => {
      expect(merchantKeyFromNarration('UPI-9876543210-SAMPLEUSER@OKEXAMPLE-EXMP0000001-400212345678-UPI')).toBe(
        'sampleuser@okexample'
      )
    })

    it('uses the handle when a slash-format name is a phone number, not the bank code', () => {
      expect(merchantKeyFromNarration('UPI/DR/412345678902/9876543210/EXMP/gpay-12345678@okexample/UPI')).toBe(
        'gpay-12345678@okexample'
      )
    })

    it('uses the handle when the name slot holds the handle', () => {
      expect(merchantKeyFromNarration('UPI/DR/412345678902/moonbeam@okexample/EXMP/UPI')).toBe('moonbeam@okexample')
    })

    it('uses the handle of a narration with no UPI name', () => {
      expect(merchantKeyFromNarration('Paid via Moonbeam.Cafe@okexample ref 412345678902')).toBe(
        'moonbeam.cafe@okexample'
      )
    })
  })

  describe('word fallback', () => {
    it('keys a card descriptor on its first significant words', () => {
      expect(merchantKeyFromNarration('SWIGGY BANGALORE IN')).toBe('swiggy bangalore')
    })

    it('removes a masked card number', () => {
      expect(merchantKeyFromNarration('POS 4160XXXXXXXX1234 SAMPLE FUEL STN')).toBe('sample fuel stn')
    })

    it('removes boilerplate, IFSC codes and reference numbers', () => {
      expect(merchantKeyFromNarration('NEFT CR-EXMP0000002-SAMPLE PAYROLL LTD-APRIL SALARY')).toBe(
        'sample payroll ltd april'
      )
      expect(merchantKeyFromNarration('IMPS-412345678901-KITE KETTLE-TXN')).toBe('kite kettle')
    })

    it('keeps at most 4 words', () => {
      expect(merchantKeyFromNarration('SAMPLE ONLINE STORE MUMBAI IN')).toBe('sample online store mumbai')
    })

    it('drops the SBI branch tail, so a non-UPI row does not key to the branch', () => {
      const key = merchantKeyFromNarration(
        'BY TRANSFER-NEFT*EXMP0000003*SAMPLE REFUND 0000012345678 AT 00001 SAMPLE NAGAR'
      )
      expect(key).toBe('sample refund')
      expect(key).not.toContain('nagar')
    })

    it('gives the fixed ATM key for a cash withdrawal, not the location', () => {
      expect(merchantKeyFromNarration('ATM WDL ATM CASH 1234 SAMPLE NAGAR')).toBe(ATM_CASH_KEY)
      expect(merchantKeyFromNarration('ATM WDL 0000012345678 AT 00001 SAMPLE NAGAR')).toBe(ATM_CASH_KEY)
    })

    it('gives the ATM key for HDFC withdrawal codes', () => {
      expect(merchantKeyFromNarration('NWD-416021XXXXXX1234-12345678-SAMPLENAGAR')).toBe(ATM_CASH_KEY)
      expect(merchantKeyFromNarration('EAW-416021XXXXXX1234-EXMP123456-SAMPLENAGAR')).toBe(ATM_CASH_KEY)
    })

    it('drops the UTR of an SBI NEFT row and keys on the sender', () => {
      expect(
        merchantKeyFromNarration(
          'DEP TFR NEFT*EXMP0000003*EXMPN52024123456*SAMPLE PAYROLL LTD 0000012345678 AT 00001 SAMPLE NAGAR'
        )
      ).toBe('sample payroll ltd')
    })

    it('drops codes that mix letters and digits', () => {
      expect(merchantKeyFromNarration('ME12AB3456CD7E/SAMPLEBILLPAYSVC')).toBe('samplebillpaysvc')
    })

    it('drops dates, so a recurring row keeps one key', () => {
      expect(merchantKeyFromNarration('CREDIT INTEREST CAPITALISED TILL 31-MAR-2024')).toBe('interest capitalised till')
      expect(merchantKeyFromNarration('CREDIT INTEREST CAPITALISED TILL 30-JUN-2024')).toBe('interest capitalised till')
    })

    it('returns null when nothing significant is left', () => {
      expect(merchantKeyFromNarration('UPI TRANSFER 412345678901')).toBeNull()
      expect(merchantKeyFromNarration('')).toBeNull()
    })
  })
})
