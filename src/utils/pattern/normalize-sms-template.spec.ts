import { normalizeSMSTemplate } from './normalize-sms-template'

describe('normalizeSMSTemplate', () => {
  it('produces the same grouping template regardless of amount magnitude', () => {
    const small = normalizeSMSTemplate('Rs.500 spent at STORE on 12-10-25. Avl bal Rs.900.00')
    const large = normalizeSMSTemplate('Rs.10000.00 spent at STORE on 12-10-25. Avl bal Rs.38984.96')
    expect(large).toBe(small)
  })

  it('treats comma-grouped and plain amounts identically', () => {
    expect(normalizeSMSTemplate('Rs 1500.00 debited')).toBe(normalizeSMSTemplate('Rs 1,500.00 debited'))
  })

  it('keeps whole plain digit runs in one <CUR><AMT> tag', () => {
    expect(normalizeSMSTemplate('Rs.10000.00 debited')).toBe('<CUR><AMT> debited')
  })

  it('tags dates and bare numbers separately from amounts', () => {
    expect(normalizeSMSTemplate('Paid Rs.100 on 15-08-25 ref 45678')).toBe('Paid <CUR><AMT> on <DATE> ref <NUM>')
  })

  it('tags a currency-less balance after the balance cue', () => {
    expect(normalizeSMSTemplate('debited Rs.50. Avl bal 20,000.')).toContain('<BAL_CUE> <BAL>')
  })

  it('tags VPAs, masked accounts and numeric references', () => {
    const normalized = normalizeSMSTemplate('Rs.250 debited from a/c **1234 to VPA swiggy@icici UPI Ref 987654321098')
    expect(normalized).toBe('<CUR><AMT> debited from a/c <LAST4> to VPA <VPA> UPI Ref <REF>')
  })

  describe('a name after "at", "to" or "from" (#273)', () => {
    // Made-up messages in a bank's wording.
    const paidTo = (name: string) => `Rs.1,500.00 debited from A/c XX0000 to ${name} on 12-04-26. Ref 987654321098`

    it('gives one text for every payee, also one with banking letters inside a word', () => {
      const texts = ['ASHA MEHTA', 'RAVI SINGH', 'HILLSIDE DINER', 'EMIRATES', 'POSTMAN CAFE'].map((name) =>
        normalizeSMSTemplate(paidTo(name))
      )
      expect(new Set(texts)).toEqual(new Set([normalizeSMSTemplate(paidTo('ASHA MEHTA'))]))
      expect(texts[0]).toContain('to <MERCH>')
    })

    it('keeps a name that holds a banking word as a whole word, capitals or not', () => {
      expect(
        normalizeSMSTemplate('Rs.500.00 withdrawn at HDFC ATM MG ROAD on 12-04-26 from A/c XX0000. Avl bal Rs.9,000.00')
      ).toBe('<CUR><AMT> withdrawn at HDFC ATM MG ROAD on <DATE> from A/c <LAST4>. <BAL_CUE> <CUR><BAL>')
      expect(
        normalizeSMSTemplate('Rs.250.00 debited from A/c XX0000 to VPA swiggy@icici on 12-04-26. UPI Ref 987654321098')
      ).toBe('<CUR><AMT> debited from A/c <LAST4> to VPA <VPA> on <DATE>. UPI Ref <REF>')
      expect(normalizeSMSTemplate('Rs.1,200.00 spent on Card XX0000 at POS DEMO STORES on 12-04-26')).toBe(
        '<CUR><AMT> spent on Card <LAST4> at POS DEMO STORES on <DATE>'
      )
      expect(normalizeSMSTemplate('Rs.1,200.00 spent on Card XX0000 at Hdfc Atm on 12-04-26')).toBe(
        '<CUR><AMT> spent on Card <LAST4> at Hdfc Atm on <DATE>'
      )
      expect(normalizeSMSTemplate(paidTo('SI TRADERS'))).toContain('to SI TRADERS')
      expect(normalizeSMSTemplate(paidTo('AUTO-PAY FUND'))).toContain('to AUTO-PAY FUND')
    })

    it('keeps an ATM apart from a shop', () => {
      const atm = normalizeSMSTemplate('Rs.1,200.00 spent on Card XX0000 at HDFC ATM on 12-04-26')
      const shop = normalizeSMSTemplate('Rs.1,200.00 spent on Card XX0000 at DEMO STORES on 12-04-26')
      expect(atm).not.toBe(shop)
    })
  })
})
