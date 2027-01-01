import { proposeSlots } from './propose-slots'

describe('proposeSlots', () => {
  it('places both placeholders', () => {
    const sms = 'Rs.250 debited from a/c **1234 to VPA swiggy@icici UPI Ref 987654321098'
    expect(proposeSlots(sms, 250, 'swiggy@icici')).toEqual({
      template: 'Rs.<AMT> debited from a/c **1234 to VPA <MERCHANT> UPI Ref 987654321098',
      amountPlaced: true,
      merchantPlaced: true,
    })
  })

  it('places comma-formatted amounts', () => {
    const sms = 'Rs.1,500.00 debited from a/c **1234 at AMAZON'
    expect(proposeSlots(sms, 1500, 'AMAZON').template).toBe('Rs.<AMT> debited from a/c **1234 at <MERCHANT>')
  })

  it('prefers the amount occurrence near a transaction verb over the balance', () => {
    const sms = 'Rs.5,000.00 debited from a/c **1234. Avl Bal Rs.5,000.00'
    const { template } = proposeSlots(sms, 5000)
    expect(template).toBe('Rs.<AMT> debited from a/c **1234. Avl Bal Rs.5,000.00')
  })

  it('matches the merchant case-insensitively', () => {
    const sms = 'Paid Rs.99 to BLINKIT via UPI'
    expect(proposeSlots(sms, 99, 'Blinkit').template).toBe('Paid Rs.<AMT> to <MERCHANT> via UPI')
  })

  it('reports when the amount cannot be located', () => {
    const result = proposeSlots('Paid Rs.99 to Blinkit', 250)
    expect(result.amountPlaced).toBe(false)
    expect(result.template).toBe('Paid Rs.99 to Blinkit')
  })

  it('finds a name whatever the spaces between its words are, and leaves the text around it', () => {
    const sms = 'Rs.480.00 spent at DEMO  CAFE on 18-08-26.  Ref 55210934'
    expect(proposeSlots(sms, 480, 'DEMO CAFE')).toEqual({
      template: 'Rs.<AMT> spent at <MERCHANT> on 18-08-26.  Ref 55210934',
      amountPlaced: true,
      merchantPlaced: true,
    })
    expect(proposeSlots('Paid Rs.99 to DEMO\nCAFE via UPI', 99, 'demo cafe').template).toBe(
      'Paid Rs.<AMT> to <MERCHANT> via UPI'
    )
  })

  it('takes a bracket or a dot in the name as text, not as a rule', () => {
    expect(proposeSlots('Paid Rs.99 to A.B (DEMO) via UPI', 99, 'A.B (DEMO)').template).toBe(
      'Paid Rs.<AMT> to <MERCHANT> via UPI'
    )
    expect(proposeSlots('Paid Rs.99 to AXB DEMO via UPI', 99, 'A.B DEMO').merchantPlaced).toBe(false)
  })

  it('ignores an Unknown merchant', () => {
    expect(proposeSlots('Paid Rs.99 to Blinkit', 99, 'Unknown').merchantPlaced).toBe(false)
  })
})
