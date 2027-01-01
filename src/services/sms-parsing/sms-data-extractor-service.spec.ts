import { SMSDataExtractor } from './sms-data-extractor-service'

describe('SMSDataExtractorService', () => {
  it('returns non-transaction for not_txn intent', () => {
    const res = SMSDataExtractor.extract('random promo message', 'not_txn')
    expect(res.isTransaction).toBe(false)
    expect(res.intent).toBe('not_txn')
    expect(res.amount).toBeUndefined()
    expect(res.raw.amounts).toEqual([])
  })

  it('extracts debit amount, bank, merchant for expense', () => {
    const sms = 'Your a/c was debited by INR 1,250 at SWIGGY on 12/10/2025. Avl bal 20,000.'
    const res = SMSDataExtractor.extract(sms, 'expense')
    expect(res.isTransaction).toBe(true)
    expect(res.intent).toBe('expense')
    expect(res.amount?.value).toBe(1250)
    expect(res.amount?.currency).toBe('INR')
    expect(res.merchant).toBe('SWIGGY')
    // bank heuristics absent here (no bank word), may be undefined
    expect(res.bank?.name === 'SBI' || res.bank === undefined).toBe(true)
    expect(res.datetimeText).toBeDefined()
    expect(res.confidence).toBeGreaterThanOrEqual(0.4)
  })

  it('extracts credit amount for income', () => {
    const sms = 'Amount credited Rs. 5,000 from EMPLOYER on 01-Jan-2025. Avl bal 25,000'
    const res = SMSDataExtractor.extract(sms, 'income')
    expect(res.isTransaction).toBe(true)
    expect(res.intent).toBe('income')
    expect(res.amount?.value).toBe(5000)
    expect(res.merchant).toBe('EMPLOYER')
  })

  it('captures multi-word merchants after case-insensitive cues', () => {
    const sms = 'Sent Rs.60.00 From HDFC Bank A/C x1234 To PhonePe Merchant On 12/04 Ref 106122334455'
    const res = SMSDataExtractor.extract(sms, 'expense')
    expect(res.amount?.value).toBe(60)
    expect(res.merchant).toBe('PhonePe Merchant')
  })

  it('does not return the bank itself as merchant', () => {
    const sms = 'Rs 500 debited from HDFC Bank account. Avl bal Rs 2,000'
    const res = SMSDataExtractor.extract(sms, 'expense')
    expect(res.amount?.value).toBe(500)
    expect(res.merchant).toBeUndefined()
  })

  it('captures a VPA named after a cue', () => {
    const sms = 'Paid Rs.180.00 to swiggy8@ybl via UPI. Ref no 456712349876.'
    const res = SMSDataExtractor.extract(sms, 'expense')
    expect(res.amount?.value).toBe(180)
    expect(res.merchant).toBe('swiggy8@ybl')
  })

  it('falls back to a VPA anywhere in the body when no cue captures a name', () => {
    const sms = 'Rs.299 debited from A/c XX4321 for UPI to VPA netflix.upi@icici on 10-07-26. Avl Bal Rs.8,000'
    const res = SMSDataExtractor.extract(sms, 'expense')
    expect(res.amount?.value).toBe(299)
    expect(res.merchant).toBe('netflix.upi@icici')
  })

  it('does not treat bank support e-mails as VPAs', () => {
    const sms = 'Rs 120 debited. Avl bal Rs 900. Queries? Write to care@hdfcbank.com'
    const res = SMSDataExtractor.extract(sms, 'expense')
    expect(res.merchant).toBeUndefined()
  })

  it('prefers verb-proximal amount over balance amount', () => {
    const sms = 'Avl bal Rs 9,999. Purchase of Rs 123 at STORE'
    const res = SMSDataExtractor.extract(sms, 'expense')
    expect(res.amount?.value).toBe(123)
  })

  it('captures UTR/RRN references (>=12 chars) and dedupes amounts', () => {
    const sms = 'IMPS UTR ABCD1234EFGH5678 credited Rs 1,000. Also note Rs 1,000 as fee'
    const res = SMSDataExtractor.extract(sms, 'income')
    expect(res.raw.refs.some((r) => r.length >= 12)).toBe(true)
    // dedup amounts should not contain two identical 1000 entries
    const amountValues = res.raw.amounts.map((a) => a.value)
    const thousandCount = amountValues.filter((v) => v === 1000).length
    expect(thousandCount).toBe(1)
  })

  it('detects bank names from known list (case-insensitive)', () => {
    const sms = 'SBI ALERT: Debited Rs 200 at MERCH on 10/10. Avl bal 5000.'
    const res = SMSDataExtractor.extract(sms, 'expense')
    expect(res.bank?.name).toBe('SBI')
  })

  it('handles different amount formats (symbol, rs, plain number after verb)', () => {
    const cases = [
      ['Paid ₹750 to ABC', 750],
      ['debited by 60.0 at XYZ', 60],
      ['received 1,234 from John', 1234],
      ['1,234 INR sent to Mark', 1234],
    ] as const

    for (const [text, expected] of cases) {
      const res = SMSDataExtractor.extract(text, 'expense')
      expect(res.amount?.value).toBe(expected)
    }
  })

  it('reduces confidence when verbs contradict intent', () => {
    const res1 = SMSDataExtractor.extract('credited Rs 100', 'expense')
    const res2 = SMSDataExtractor.extract('debited Rs 100', 'income')
    expect(res1.confidence).toBeLessThan(0.9)
    expect(res2.confidence).toBeLessThan(0.9)
  })

  describe('other wordings of money out (#269)', () => {
    it.each([
      ['Quokka Bank A/c *0000 Debited Rs:151.00 on 25-08-2026 by Mob Bk ref 400000000005. Avl Bal Rs:7138.46.', 151],
      ['INR.1,000.00 debited from A/c XX0000 to SWIGGY on 18-Aug-26. Avl Bal INR.5,000.00', 1000],
      ['Acct XXXX0000 Dr. INR 7.00 on 13/09/26 to ASHA RAO; UPI: 400000000001; Bal INR 8,018.54.', 7],
      ['Rs.230.00 Dr. from A/C XXXXXX1234 and Cr. to example@okbank. AvlBal:Rs618.85', 230],
      [
        'Card xx0000 used at SampleMerchant Store for INR 100.00 on 01/08/26. Avl limit INR 99999.99; due INR 50.00.',
        100,
      ],
      ['Txn Rs.100.00 On Quokka Bank Card 0000 At sample.vpa@okbank by UPI 400000000004', 100],
      ['Your A/c XX0000 has a debit by transfer of Rs 500.00 on 12-05-26. Avl Bal Rs 1,000.00', 500],
    ])('reads the amount of %p', (sms, amount) => {
      expect(SMSDataExtractor.extract(sms, 'expense').amount?.value).toBe(amount)
    })

    it('reads no rupee amount in a card spend abroad that names the limit in rupees', () => {
      const sms =
        'Quokka Credit Card xx0000 used at SampleMerchant Store for EUR 100.00 on 01/09/26. Avl limit INR 99999.99; due INR 50.00.'
      expect(SMSDataExtractor.extract(sms, 'expense').amount).toBeUndefined()
    })
  })

  describe('a balance or a limit is never the amount (#268)', () => {
    const WORDS = [
      'Avl Lmt: INR',
      'Avbl Limit: INR',
      'Available limit is INR.',
      'Available credit limit is Rs',
      'Limit Rs',
      'your passbook balance against ABCD00000000 is Rs.',
      'Avl Bal Rs',
      'New Bal :INR',
      'Current outstanding is Rs',
    ]

    it.each(WORDS)('"%s" after the spend', (words) => {
      const res = SMSDataExtractor.extract(`INR 500.00 spent on your card at SHOP. ${words} 99,999.00`, 'expense')
      expect(res.amount?.value).toBe(500)
    })

    it.each(WORDS)('"%s" before the spend', (words) => {
      const res = SMSDataExtractor.extract(`${words} 99,999.00. INR 500.00 spent on your card at SHOP`, 'expense')
      expect(res.amount?.value).toBe(500)
    })

    it.each(WORDS)('"%s" alone gives no amount', (words) => {
      const res = SMSDataExtractor.extract(`Transaction successful on your card at SHOP. ${words} 99,999.00`, 'expense')
      expect(res.amount).toBeUndefined()
      expect(res.raw.amounts).toEqual([])
    })

    it.each([
      [
        'INR 1,604.00 spent using ICICI Bank Card XX0000 on 01-May-26 on ONYX BAR. Avl Limit: INR 99,99,999.99. If not you, call 1800 2662/SMS BLOCK 0000 to 5676700.',
        1604,
        undefined,
      ],
      [
        'Spent INR 1234 using Axis Bank Credit Card no. XX0000 on 16-11-26 01:17:02 IST at SAMPLE MERCHANT. Avl limit: INR 99999. Not you? SMS BLOCK 0000 to +910000000000.',
        1234,
        'SAMPLE MERCHANT',
      ],
      [
        'HSBC creditcard xxxxx0000 used at SampleMerchant Store for INR 100.00 on 01/07/26.Limit Rs 99999.99 Due Rs 5000.00.Report fraud on +910000000000',
        100,
        'SampleMerchant Store',
      ],
      [
        'ALERT: INR 1,000.00 is spent on your BOBCARD ending 0000 at Samplestore on 30-09-2026. Available credit limit is Rs 99,000.00, Current outstanding is Rs 0.00. Not you?',
        1000,
        'Samplestore',
      ],
      [
        'Rs.500 spent on HDFC Bank Card x5432 at BPCL FUEL POINT on 2024-01-31:17:24:52 Avl bal: Rs.1269999.05.Not You?',
        500,
        'BPCL FUEL POINT',
      ],
      [
        'Your A/C XXXXX000 is debited by INR 1,234.00 on 16/05/26 09:30. New Bal :INR 0.00. Call us on 180010888 for dispute.',
        1234,
        undefined,
      ],
    ])('an ordinary spend reads as before: %s', (sms, amount, merchant) => {
      const res = SMSDataExtractor.extract(sms, 'expense')
      expect(res.amount?.value).toBe(amount)
      expect(res.merchant).toBe(merchant)
    })

    it('keeps a spend whose figure equals the balance', () => {
      const res = SMSDataExtractor.extract('Avl Bal Rs 500.00. Rs 500.00 debited at SHOP', 'expense')
      expect(res.amount?.value).toBe(500)
    })

    it('never gives a passbook balance as the amount of a contribution', () => {
      const sms =
        'Dear 0XXXXXXXX000, your passbook balance against ABCDE0000000000000000 is Rs. 1,23,456/-. Contribution of Rs. 4,567/- for due month 112026 has been received.'
      const res = SMSDataExtractor.extract(sms, 'income')
      expect(res.amount?.value).toBe(4567)
      expect(res.raw.balances.map((b) => b.value)).toEqual([123456])
      expect(res.raw.amounts.map((a) => a.value)).toEqual([4567])
    })

    it('keeps a shop called NEW BALANCE, with the amount of the spend', () => {
      const res = SMSDataExtractor.extract(
        'INR 2,999.00 spent on your card at NEW BALANCE on 12-05-26. Avl Lmt: INR 50,000.00',
        'expense'
      )
      expect(res.amount?.value).toBe(2999)
      expect(res.merchant).toBe('NEW BALANCE')
    })

    it('keeps a shop with Limit in its name', () => {
      const res = SMSDataExtractor.extract(
        'Rs 450.00 paid at SPEED LIMIT CAFE on 12-05-26. Avl bal Rs 9,000',
        'expense'
      )
      expect(res.amount?.value).toBe(450)
      expect(res.merchant).toBe('SPEED LIMIT CAFE')
    })

    it('ends a merchant where a balance begins', () => {
      const res = SMSDataExtractor.extract('Rs 450.00 paid to RAVI KUMAR New bal: Rs 9,000', 'expense')
      expect(res.merchant).toBe('RAVI KUMAR')
    })
  })

  describe('a spend in another currency has no rupee amount but its own (#268)', () => {
    it.each([
      'Transaction Successful! SGD 100.00 spent on your IDFC FIRST Bank Credit Card ending XX0000 at SAMPLE MERCHANT on 01 SEP 2026 at 11:38 AM Avbl Limit: INR 99999.9 If not done by you, call 180010888',
      'HSBC Credit Card xx0000 used at SampleMerchant Store for EUR 100.00 on 01/09/26. Avl limit INR 99999.99; due INR 50.00. Call +910000000000 to report fraud.',
      'USD 5.90 spent on your card at SAMPLE CLOUD on 02-09-26. Limit Rs 99999.99 Due Rs 5000.00',
      'Transaction Successful! SGD 0.00 has been spent on your IDFC FIRST Bank Credit Card ending in XXXX0000 at BUS/MRT via Google Pay. Available limit: INR 99999.9.',
      "You've paid USD 42.50 at SampleCloud with your Credit Card xxXX0000 and earned reward points.",
    ])('no amount: %s', (sms) => {
      expect(SMSDataExtractor.extract(sms, 'expense').amount).toBeUndefined()
    })

    it('reads the rupees the message gives for the same spend', () => {
      expect(
        SMSDataExtractor.extract('USD 10.00 (INR 850.00) spent at SHOP. Avl Lmt: INR 50,000', 'expense').amount?.value
      ).toBe(850)
    })

    it.each([
      [
        'INR 1,250.00 spent on your ICICI Bank Card XX0000 at BOOK HAVEN on 01-Dec-26. Get $5 off on your next order at example.invalid',
        'expense',
        1250,
      ],
      [
        'Rs.8,500.00 debited from A/c XX0000 on 01-Dec-26 to load your Forex Card with USD 100.00. Avl Bal Rs.20,000.00',
        'expense',
        8500,
      ],
      [
        'INR 85,000.00 debited from A/c XX0000 on 01-Dec-26 towards outward remittance of USD 1,000.00. Ref 000000000000',
        'expense',
        85000,
      ],
      ['Your card XX0000 was charged INR 1,234.56 for USD 14.99 at NETFLIX on 01-Dec-26.', 'expense', 1234.56],
      [
        'Rs 8,300.00 credited to A/c XX0000 on 01-Dec-26 for inward remittance of USD 100.00. Avl Bal Rs 30,000.00',
        'income',
        8300,
      ],
    ] as const)('reads a rupee spend with a foreign figure after it: %s', (sms, intent, amount) => {
      expect(SMSDataExtractor.extract(sms, intent).amount?.value).toBe(amount)
    })

    it('reads no rupees that are not plainly for the spend', () => {
      expect(
        SMSDataExtractor.extract('USD 10.00 spent at SHOP, debited as INR 850.00', 'expense').amount
      ).toBeUndefined()
    })
  })
})
