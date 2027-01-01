import { extractWithTemplate } from './extract-with-template'

const HDFC_TEMPLATE =
  'Rs.<AMT> debited from a/c **1234 on 12-07-25 to VPA <MERCHANT> UPI Ref 123456789012. Avl Bal Rs.5,000.00 - HDFC Bank'

const ICICI_TEMPLATE =
  'INR <AMT> spent using ICICI Bank Card XX9004 on 10-Jul-26 on <MERCHANT>. Avl Limit: INR 2,28,386.18. If not you, call 1800 2662/SMS BLOCK 9004 to 9215676766.'

describe('extractWithTemplate', () => {
  it('extracts amount and merchant from a matching message', () => {
    const sms =
      'Rs.250 debited from a/c **1234 on 15-08-25 to VPA swiggy@icici UPI Ref 987654321098. Avl Bal Rs.3,750.25 - HDFC Bank'
    expect(extractWithTemplate(HDFC_TEMPLATE, sms)).toEqual({ amount: 250, merchantRaw: 'swiggy@icici' })
  })

  it('parses comma-grouped amounts', () => {
    const sms =
      'Rs.1,23,456.78 debited from a/c **1234 on 15-08-25 to VPA dealer@hdfcbank UPI Ref 987654321098. Avl Bal Rs.3,750.25 - HDFC Bank'
    expect(extractWithTemplate(HDFC_TEMPLATE, sms)?.amount).toBe(123456.78)
  })

  it('extracts across month boundaries: a July template reads a May message', () => {
    const sms =
      'INR 548.00 spent using ICICI Bank Card XX9004 on 29-May-26 on WWW AIRTEL. Avl Limit: INR 2,31,752.16. If not you, call 1800 2662/SMS BLOCK 9004 to 9215676766.'
    expect(extractWithTemplate(ICICI_TEMPLATE, sms)).toEqual({ amount: 548, merchantRaw: 'WWW AIRTEL' })
  })

  it('tolerates drift in every digit-bearing token at once (card, date, limit, callback numbers)', () => {
    const sms =
      'INR 1,299.00 spent using ICICI Bank Card XX1234 on 02-Jan-27 on SWIGGY. Avl Limit: INR 90,000.00. If not you, call 1800 9999/SMS BLOCK 1234 to 9999999999.'
    expect(extractWithTemplate(ICICI_TEMPLATE, sms)).toEqual({ amount: 1299, merchantRaw: 'SWIGGY' })
  })

  it('extracts a merchant whose words also appear as template literals', () => {
    const sms =
      'INR 750.00 spent using ICICI Bank Card XX9004 on 01-Jun-26 on ICICI BANK INSURANCE. Avl Limit: INR 1,00,000.00. If not you, call 1800 2662/SMS BLOCK 9004 to 9215676766.'
    expect(extractWithTemplate(ICICI_TEMPLATE, sms)).toEqual({ amount: 750, merchantRaw: 'ICICI BANK INSURANCE' })
  })

  it('extracts multi-word merchants bounded by literal anchors', () => {
    const template = 'A/C X1234 debited by <AMT> on date 12Jul25 trf to <MERCHANT> Refno 123456789012. -SBI'
    const sms = 'A/C X9999 debited by 35.0 on date 15Aug25 trf to PARKING PLAZA Refno 999888777666. -SBI'
    expect(extractWithTemplate(template, sms)).toEqual({ amount: 35, merchantRaw: 'PARKING PLAZA' })
  })

  it('extracts a merchant at the end of the message without trailing whitespace', () => {
    expect(extractWithTemplate('Paid Rs.<AMT> to <MERCHANT>', 'Paid Rs.99 to Blinkit  ')).toEqual({
      amount: 99,
      merchantRaw: 'Blinkit',
    })
  })

  it('reads a multi-line message against a single-line template', () => {
    const sms =
      'INR 548.00 spent using ICICI Bank Card XX9004\non 29-May-26 on WWW AIRTEL.\nAvl Limit: INR 2,31,752.16.\nIf not you, call 1800 2662/SMS BLOCK 9004 to 9215676766.'
    expect(extractWithTemplate(ICICI_TEMPLATE, sms)).toEqual({ amount: 548, merchantRaw: 'WWW AIRTEL' })
  })

  it('tolerates a date changing shape into multiple tokens (29-May-26 → 29 May 26)', () => {
    const sms =
      'INR 548.00 spent using ICICI Bank Card XX9004 on 29 May 26 on WWW AIRTEL. Avl Limit: INR 2,31,752.16. If not you, call 1800 2662/SMS BLOCK 9004 to 9215676766.'
    expect(extractWithTemplate(ICICI_TEMPLATE, sms)).toEqual({ amount: 548, merchantRaw: 'WWW AIRTEL' })
  })

  it('tolerates volatile tokens shrinking or growing (8-12-25 for 12-07-25, Ref 55 for a 12-digit ref)', () => {
    const sms =
      'Rs.8 debited from a/c **1234 on 8-12-25 to VPA swiggy@icici UPI Ref 55. Avl Bal Rs.3,750.25 - HDFC Bank'
    expect(extractWithTemplate(HDFC_TEMPLATE, sms)).toEqual({ amount: 8, merchantRaw: 'swiggy@icici' })
  })

  it('rejects a truncated message', () => {
    expect(extractWithTemplate(ICICI_TEMPLATE, 'INR 548.00 spent using ICICI Bank Card XX9004 on 29-May')).toBeNull()
  })

  it('strips a fused rupee symbol from the amount', () => {
    expect(
      extractWithTemplate('Sent ₹<AMT> to <MERCHANT> via UPI Ref 5551', 'Sent ₹1,299.00 to Uber Rides via UPI Ref 9982')
    ).toEqual({
      amount: 1299,
      merchantRaw: 'Uber Rides',
    })
  })

  it('strips punctuation on both sides of a placeholder', () => {
    const template = 'You spent Rs.<AMT>. Bal Rs.900 on card **4291 at <MERCHANT>'
    expect(extractWithTemplate(template, 'You spent Rs.99. Bal Rs.500 on card **4291 at DMart')).toEqual({
      amount: 99,
      merchantRaw: 'DMart',
    })
  })

  it('matches template literals case-insensitively', () => {
    const sms =
      'RS.250 DEBITED FROM A/C **1234 ON 15-08-25 TO VPA SWIGGY@ICICI UPI REF 987654321098. AVL BAL RS.3,750.25 - HDFC BANK'
    expect(extractWithTemplate(HDFC_TEMPLATE, sms)).toEqual({ amount: 250, merchantRaw: 'SWIGGY@ICICI' })
  })

  describe('times and month names', () => {
    const TIMED_TEMPLATE = 'Rs.<AMT> spent at <MERCHANT> on 05 Mar 2026 10:15 AM. Avl bal Rs.5,000.00'

    it('reads an afternoon message with a morning template (AM / PM may differ)', () => {
      const sms = 'Rs.250 spent at City Books on 05 Mar 2026 04:40 PM. Avl bal Rs.4,750.00'
      expect(extractWithTemplate(TIMED_TEMPLATE, sms)).toEqual({ amount: 250, merchantRaw: 'City Books' })
    })

    it('reads AM / PM with dots and punctuation', () => {
      const template = 'Rs.<AMT> paid to <MERCHANT> at 10:15 a.m., Ref 123456789012'
      const sms = 'Rs.90 paid to Tea Stall at 04:40 p.m., Ref 987654321098'
      expect(extractWithTemplate(template, sms)).toEqual({ amount: 90, merchantRaw: 'Tea Stall' })
    })

    it('reads a month name that changes next to a number', () => {
      const sms = 'Rs.250 spent at City Books on 06 Jun 2026 10:20 AM. Avl bal Rs.4,750.00'
      expect(extractWithTemplate(TIMED_TEMPLATE, sms)).toEqual({ amount: 250, merchantRaw: 'City Books' })

      const monthFirst = 'Rs.<AMT> debited on May 05, 2026 at <MERCHANT>. Ref 123456789012'
      const sms2 = 'Rs.40 debited on Sept 15, 2026 at Corner Shop. Ref 987654321098'
      expect(extractWithTemplate(monthFirst, sms2)).toEqual({ amount: 40, merchantRaw: 'Corner Shop' })
    })

    it('keeps a month word away from numbers structural: "may" in a sentence must match', () => {
      const template = 'Rs.<AMT> sent to <MERCHANT>. If not you, you may call 18001234567'
      const sms = 'Rs.75 sent to City Books. If not you, you must call 18001234567'
      expect(extractWithTemplate(template, sms)).toBeNull()
      expect(extractWithTemplate(template, 'Rs.75 sent to City Books. If not you, you may call 18009999999')).toEqual({
        amount: 75,
        merchantRaw: 'City Books',
      })
    })

    it('still rejects any other word that changes', () => {
      const sms = 'Rs.250 refunded at City Books on 05 Mar 2026 10:15 AM. Avl bal Rs.5,250.00'
      expect(extractWithTemplate(TIMED_TEMPLATE, sms)).toBeNull()
    })
  })

  it('rejects a structurally different message (credited vs debited)', () => {
    const sms =
      'Rs.250 credited to a/c **1234 on 15-08-25 from VPA someone@okabc UPI Ref 987654321098. Avl Bal Rs.3,750.25 - HDFC Bank'
    expect(extractWithTemplate(HDFC_TEMPLATE, sms)).toBeNull()
  })

  it('rejects a message that flips a single word even when everything else aligns', () => {
    const sms =
      'Rs.250 credited from a/c **1234 on 15-08-25 to VPA swiggy@icici UPI Ref 987654321098. Avl Bal Rs.3,750.25 - HDFC Bank'
    expect(extractWithTemplate(HDFC_TEMPLATE, sms)).toBeNull()
  })

  it('rejects a message with an inserted word', () => {
    const sms =
      'Rs.250 debited from your a/c **1234 on 15-08-25 to VPA swiggy@icici UPI Ref 987654321098. Avl Bal Rs.3,750.25 - HDFC Bank'
    expect(extractWithTemplate(HDFC_TEMPLATE, sms)).toBeNull()
  })

  it('rejects an unrelated message from another bank', () => {
    const sms = 'Flat 50% off! Order now for just Rs.99. T&C apply.'
    expect(extractWithTemplate(ICICI_TEMPLATE, sms)).toBeNull()
  })

  it('returns null when the matched amount is not a valid value', () => {
    const sms =
      'Rs.0 debited from a/c **1234 on 15-08-25 to VPA swiggy@icici UPI Ref 987654321098. Avl Bal Rs.3,750.25 - HDFC Bank'
    expect(extractWithTemplate(HDFC_TEMPLATE, sms)).toBeNull()
  })

  it('returns null when the merchant slot captures nothing', () => {
    const sms =
      'Rs.250 debited from a/c **1234 on 15-08-25 to VPA UPI Ref 987654321098. Avl Bal Rs.3,750.25 - HDFC Bank'
    expect(extractWithTemplate(HDFC_TEMPLATE, sms)).toBeNull()
  })

  it('returns null for adjacent placeholders with no anchor between them', () => {
    expect(extractWithTemplate('Paid <AMT> <MERCHANT> today', 'Paid 250 Swiggy today')).toBeNull()
  })

  it('returns null for empty input', () => {
    expect(extractWithTemplate('', 'any message')).toBeNull()
    expect(extractWithTemplate(HDFC_TEMPLATE, '')).toBeNull()
  })

  it('extracts merchant only when the template has no amount placeholder', () => {
    expect(extractWithTemplate('You paid <MERCHANT> successfully', 'You paid Zomato successfully')).toEqual({
      merchantRaw: 'Zomato',
    })
  })

  describe('a template that reads a limit or a balance (#268)', () => {
    const LIMIT_TEMPLATE =
      'Transaction Successful! INR 370.80 spent on your IDFC FIRST Bank Credit Card ending XX0000 at <MERCHANT> on 05 JUL 2026 at 11:54 AM Avbl Limit: INR <AMT> If not done by you, call 180010888'

    it('reads nothing, also from a foreign spend', () => {
      const rupees =
        'Transaction Successful! INR 120.00 spent on your IDFC FIRST Bank Credit Card ending XX0000 at SAMPLE CAFE on 06 JUL 2026 at 10:02 AM Avbl Limit: INR 99,879.80 If not done by you, call 180010888'
      expect(extractWithTemplate(LIMIT_TEMPLATE, rupees)).toBeNull()
      expect(
        extractWithTemplate(
          'Txn of Rs 500 at <MERCHANT>. Avl Bal: Rs.<AMT>',
          'Txn of Rs 500 at SHOP. Avl Bal: Rs.9,000'
        )
      ).toBeNull()
      expect(
        extractWithTemplate('Paid at <MERCHANT>. New Bal :INR <AMT>', 'Paid at SHOP. New Bal :INR 9,000.00')
      ).toBeNull()
    })

    it('still reads a template with a limit further on', () => {
      const sms =
        'INR 548.00 spent using ICICI Bank Card XX9004 on 29-May-26 on WWW AIRTEL. Avl Limit: INR 2,31,752.16. If not you, call 1800 2662/SMS BLOCK 9004 to 9215676766.'
      expect(extractWithTemplate(ICICI_TEMPLATE, sms)).toEqual({ amount: 548, merchantRaw: 'WWW AIRTEL' })
    })

    it('reads no card spend abroad with a rupee template (#269)', () => {
      const abroad = 'Card xx0000 used at SHOP for EUR 100.00 on 01/09/26. Avl limit INR 99999.99; due INR 50.00.'
      expect(extractWithTemplate('Card xx0000 used at <MERCHANT> for INR <AMT> on 01/08/26.', abroad)).toBeNull()
      expect(extractWithTemplate('Card xx0000 used at <MERCHANT> for <AMT> on 01/08/26.', abroad)).toBeNull()
      expect(
        extractWithTemplate(
          'Card xx0000 used at <MERCHANT> for INR 100.00 on 01/08/26. Avl limit INR 99999.99; due INR <AMT>.',
          abroad
        )
      ).toBeNull()
    })

    it('reads the amount of a shop called NEW BALANCE', () => {
      const template = 'INR <AMT> spent on your card at <MERCHANT> on 12-05-26. Avl Lmt: INR 50,000.00'
      const sms = 'INR 2,999.00 spent on your card at NEW BALANCE on 14-05-26. Avl Lmt: INR 47,001.00'
      expect(extractWithTemplate(template, sms)).toEqual({ amount: 2999, merchantRaw: 'NEW BALANCE' })
    })
  })
})
