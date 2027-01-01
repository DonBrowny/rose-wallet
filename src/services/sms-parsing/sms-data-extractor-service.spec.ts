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
        // No shop before #272: it stands after the "on" that follows the date.
        'ONYX BAR',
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
  describe('finds the shop in more bank wordings, only where at, to, from and a UPI ID find none (#272)', () => {
    const read = (sms: string, intent: 'expense' | 'income' = 'expense') => SMSDataExtractor.extract(sms, intent)

    it.each([
      [
        'INR 1,604.00 spent using DEMO Bank Card XX0000 on 09-May-26 on DEMO BAKERY. Avl Limit: INR 9,999.00.',
        'DEMO BAKERY',
      ],
      [
        'INR 250.00 spent using DEMO Bank Card XX0000 on 09-May-26 19:53:18 on DEMO BAKERY. Avl Limit: INR 9,999.00.',
        'DEMO BAKERY',
      ],
      ['INR 250.00 spent on card XX0000 on 09/05/26, 10:19 PM on DEMO BAKERY.', 'DEMO BAKERY'],
      ['INR 250.00 spent on card XX0000 on 09MAY26 on DEMO BAKERY.', 'DEMO BAKERY'],
    ])('after the "on" that follows a date: %s', (sms, merchant) => {
      const res = read(sms)
      expect(res.merchant).toBe(merchant)
      expect(res.raw.merchantPlace).toBe('after-date')
    })

    it.each([
      'INR 250.00 spent on DEMO BAKERY card XX0000.',
      'INR 250.00 spent using DEMO Bank Card XX0000 on 09-May-26 on your card.',
      'INR 250.00 spent on 09-May-26 on DEMO Bank Card XX0000.',
      'INR 250.00 debited on 09-May-26 on A/c XX0000.',
      'INR 250.00 debited on 09-May-26 on 10-May-26.',
      'INR 250.00 debited on 09-May-26 on Monday.',
      'INR 250.00 debited on 09-May-26 on May 10.',
    ])('refuses a first "on", an account, a card, a date, a day or a month: %s', (sms) => {
      expect(read(sms).merchant).toBeUndefined()
    })

    it.each([
      ['DEMO Bank Acct XX000 debited for Rs 14.00 on 09-May-26; DEMO METRO credited. UPI:000000000001.', 'DEMO METRO'],
      [
        'DEMO Bank Acct XX000 debited for Rs 14.00 on 09-May-26; DR. DEMO CLINIC credited. UPI:000000000001.',
        'DR. DEMO CLINIC',
      ],
      ['Your A/c XX0000 debited by Rs. 750.00 on 09/05/26; M/S A.B. MART credited. RRN 000000000001.', 'M/S A.B. MART'],
      ['Your A/c XX0000 debited by Rs. 750.00 on 09/05/26; CUSTOMER NAME credited. RRN 000000000001.', 'CUSTOMER NAME'],
    ])('names the payee of "; NAME credited" in a debit, all of it: %s', (sms, merchant) => {
      const res = read(sms)
      expect(res.merchant).toBe(merchant)
      expect(res.raw.merchantPlace).toBe('credited')
    })

    it.each([
      'amount credited',
      'refund credited',
      'your A/c XX0000 credited',
      'Rs 45.00 credited',
      'beneficiary credited',
      'customer credited',
      'the beneficiary credited',
    ])('refuses "; %s"', (words) => {
      expect(
        read(`DEMO Bank Acct XX000 debited for Rs 45.00 on 09-May-26; ${words}. UPI:000000000001.`).merchant
      ).toBeUndefined()
    })

    it('reads no payee of "; NAME credited" for money in', () => {
      expect(read('Rs 45.00 received on 09-May-26; DEMO METRO credited.', 'income').merchant).toBeUndefined()
    })

    it.each([
      [
        'INR 726.00 debited A/c no. XX1234 09-05-26, 10:19:49 UPI/P2M/000000000001/DEMO CAFE Not you? SMS BLOCKUPI to 5676700 Demo Bank',
        'DEMO CAFE',
      ],
      ['INR 726.00 debited A/c XX1234 on 09-05-26 UPI/P2A/000000000001/DEMO CAFE/DEMO Bank', 'DEMO CAFE'],
      [
        'DEMO BANK Ac X0000 debited for INR 500.00 on 09MAY26. IMPS:000000000001/Mr DEMO NAME. Bal INR 1,000.00.',
        'Mr DEMO NAME',
      ],
      ['INR 500.00 debited on 09-05-26. RTGS/DEMO0000001/DR/DEMO TRADERS.', 'DEMO TRADERS'],
    ])('names the first piece after the reference in a run of slashes after a payment rail: %s', (sms, merchant) => {
      const res = read(sms)
      expect(res.merchant).toBe(merchant)
      expect(res.raw.merchantPlace).toBe('slashes')
    })

    it.each([
      'INR 500.00 debited from A/c XX0000 on 09-05-26. Not you? Call 1800 0000/SMS BLOCK 0000 to 5676700.',
      'INR 500.00 debited from a/c XX0000 on 09-05-26. DEBIT/ATM Card.',
      'INR 500.00 debited from Acct XX0000 on 09/05/26 for DEMO.',
      'INR 500.00 debited. Details at demobank.example.com/UPI/000000000001/DEMO.',
      'INR 500.00 debited. UPI/P2M/DEMO CAFE/000000000001.',
      'INR 500.00 debited. UPI/P2M/000000000001/P2A.',
      'INR 500.00 debited. UPI/000000000001/DEMO BANK.',
      'INR 500.00 debited. UPI/000000000001/000000000002.',
      'INR 500.00 debited. UPI/000000000001/Not you? Call 5676700/DEMO.',
    ])('refuses any other slash, and a rail, a direction, a bank or digits in the run: %s', (sms) => {
      expect(read(sms).merchant).toBeUndefined()
    })

    it.each([
      [
        'UPDATE: INR 500.00 debited from A/c XX0000 on 09-05-26. Info: DEMO BAKERY. Avl Bal INR 1,000.00',
        'DEMO BAKERY',
        'info',
      ],
      [
        'UPDATE: INR 500.00 debited from A/c XX0000 on 09-05-26. Info: NEFT/000000000000/DEMO STORES. Avl Bal INR 1,000.00',
        'DEMO STORES',
        'slashes',
      ],
      [
        'Your A/c XX0000 has been debited by Rs. 500.00 on 09-05-2026. Info: NEFT/ DEMO0000X0000000/DEMO STORES.\nNew bal: Rs. 1,000.00. Team Demo Bank',
        'DEMO STORES',
        'slashes',
      ],
    ])('after "Info:": %s', (sms, merchant, place) => {
      const res = read(sms)
      expect(res.merchant).toBe(merchant)
      expect(res.raw.merchantPlace).toBe(place)
    })

    it.each([
      'UPDATE: INR 500.00 debited from A/c XX0000 on 09-05-26. Info: EMI 00000000 Chq S00000000000 000000000000. Avl bal:INR 1,000.00',
      'UPDATE: INR 500.00 debited from A/c XX0000 on 09-05-26. Info: Chq S00000000000.',
      'UPDATE: INR 500.00 debited from A/c XX0000 on 09-05-26. Info: S00000000000.',
      'UPDATE: INR 500.00 debited from A/c XX0000 on 09-05-26. Info: NEFT.',
      'UPDATE: INR 500.00 debited from A/c XX0000 on 09-05-26. Info: BATCHID:0000-DEMO.',
    ])('refuses a rail, an EMI, a cheque or a code after "Info:": %s', (sms) => {
      expect(read(sms).merchant).toBeUndefined()
    })

    it.each([
      ['INR 500.00 refunded by DEMO SHOP on 09/MAY/2026 & adjusted against Demo Bank Credit Card 0000.', 'DEMO SHOP'],
      ['Transaction Reversed!On Demo Card xx0000 Amt: Rs.2 By DEMOPAY0000000 On 2026-07-06:17:23:32', 'DEMOPAY0000000'],
    ])('after "by", for money in: %s', (sms, merchant) => {
      const res = read(sms, 'income')
      expect(res.merchant).toBe(merchant)
      expect(res.raw.merchantPlace).toBe('by')
    })

    it.each([
      'Your a/c no. XX0000 is credited by Rs.100.00 on 09-05-26.',
      'Your a/c is credited with INR 100.00 by UPI on 09-05-26.',
      'Your a/c is credited with INR 100.00 on 09-05-26 by A/c linked to mobile XX0000.',
      'Your a/c is credited with INR 100.00 by an A/C linked to mobile XX0000.',
      'Your a/c is credited with INR 100.00 by cheque on 09-05-26.',
      'Your a/c is credited with INR 100.00 by you.',
      'Your a/c is credited with INR 100.00 by 30-May-26.',
      'Your a/c is credited with INR 100.00 by Mr. DEMO NAME.',
      'Your a/c is credited with INR 100.00 by BRANCH. Avl Bal Rs 1,000.00.',
    ])('refuses "by" with an amount, a rail, an account, a cheque, you, a date or a title: %s', (sms) => {
      expect(read(sms, 'income').merchant).toBeUndefined()
    })

    it.each([
      'Your A/c XX0000 debited by 50.0 on 09-05-26 for DEMO CAFE transaction.',
      'Rs 500.00 debited by SBI Debit Card XX0000 on 09-05-26.',
      'Rs 500.00 debited from A/c XX0000 on 09-05-26. If not done by you, call 5676700.',
      'Rs 500.00 debited from A/c XX0000 on 09-05-26 by DEMO SHOP.',
    ])('never reads a name after "by" for money out: %s', (sms) => {
      expect(read(sms).merchant).toBeUndefined()
    })

    it.each([
      // After a date's "on".
      ['INR 500.00 spent on 09-May-26 on E-commerce txn.', 'expense'],
      ['INR 500.00 spent on 09-May-26 on Contactless txn.', 'expense'],
      ['INR 500.00 spent on 09-May-26 on International txn.', 'expense'],
      ['INR 500.00 debited on 09-May-26 on Online transaction.', 'expense'],
      ['INR 500.00 debited on 09-May-26 on ATM withdrawal.', 'expense'],
      ['INR 500.00 debited on 09-May-26 on Successful transaction.', 'expense'],
      ['INR 500.00 debited on 09-May-26 on request.', 'expense'],
      ['INR 500.00 debited on 09-May-26 on behalf of DEMO.', 'expense'],
      // "; NAME credited".
      ['INR 500.00 debited from A/c XX0000 on 09-May-26; Interest credited.', 'expense'],
      ['INR 500.00 debited from A/c XX0000 on 09-May-26; Salary credited.', 'expense'],
      ['INR 500.00 debited from A/c XX0000 on 09-May-26; Self credited.', 'expense'],
      ['INR 500.00 debited from A/c XX0000 on 09-May-26; Wallet credited.', 'expense'],
      ['INR 500.00 debited from A/c XX0000 on 09-May-26; Reward points credited.', 'expense'],
      // Between slashes.
      ['INR 500.00 debited A/c XX0000 UPI/000000000001/NA', 'expense'],
      ['INR 500.00 debited A/c XX0000 UPI/000000000001/Payment', 'expense'],
      ['INR 500.00 debited A/c XX0000 UPI/000000000001/Collect request', 'expense'],
      ['INR 500.00 debited A/c XX0000 UPI/000000000001/Sent using Demo App', 'expense'],
      ['INR 500.00 debited A/c XX0000 NEFT/DEMO0000001/Self', 'expense'],
      ['INR 500.00 debited A/c XX0000 IMPS/000000000001/Transfer', 'expense'],
      ['INR 500.00 debited A/c XX0000 NEFT/000000000001/SBIN', 'expense'],
      // After "Info:".
      ['INR 500.00 debited from A/c XX0000. Info: Online payment', 'expense'],
      ['INR 500.00 debited from A/c XX0000. Info: ATM WDL', 'expense'],
      ['INR 500.00 debited from A/c XX0000. Info: Self transfer', 'expense'],
      ['INR 500.00 debited from A/c XX0000. Info: Transfer', 'expense'],
      ['INR 500.00 debited from A/c XX0000. Info: Annual fee', 'expense'],
      ['INR 500.00 debited from A/c XX0000. Info: Debit Card charges', 'expense'],
      // After "by", money in.
      ['A/c XX0000 credited with Rs 500.00 by Salary.', 'income'],
      ['A/c XX0000 credited with Rs 500.00 by deposit.', 'income'],
      ['A/c XX0000 credited with Rs 500.00 by reversal.', 'income'],
      ['A/c XX0000 credited with Rs 500.00 by refund of txn.', 'income'],
      ['A/c XX0000 credited with Rs 500.00 by Interest.', 'income'],
      ['A/c XX0000 credited with Rs 500.00 by IFT.', 'income'],
      ['A/c XX0000 credited with Rs 500.00. Pay by due date 09-Jun-26.', 'income'],
      ['A/c XX0000 credited with Rs 500.00. Know more by clicking the link.', 'income'],
    ] as const)('refuses words that name no shop, in every new place: %s', (sms, intent) => {
      expect(read(sms, intent).merchant).toBeUndefined()
    })

    it.each([
      ['INR 500.00 debited A/c XX0000 UPI/000000000001/NA/DEMO CAFE', 'DEMO CAFE'],
      ['INR 500.00 debited A/c XX0000 UPI/DR/000000000001/SBIN/DEMO CAFE', 'DEMO CAFE'],
      ['INR 500.00 debited A/c XX0000 UPI/DR/000000000001/PAYMENT FROM PHONE/DEMO CAFE', 'DEMO CAFE'],
    ])('skips a placeholder, a remark or the payee bank in a run of slashes: %s', (sms, merchant) => {
      expect(read(sms).merchant).toBe(merchant)
    })

    it.each([
      ['INR 250.00 spent on card XX0000 at DEMO CAFE on 09-May-26 on DEMO BAKERY.', 'DEMO CAFE'],
      ['INR 250.00 debited on 09-May-26; DEMO METRO credited. Paid to demometro@upi', 'demometro@upi'],
    ])('leaves a name that at, to, from or a UPI ID reads as it was: %s', (sms, merchant) => {
      const res = read(sms)
      expect(res.merchant).toBe(merchant)
      expect(res.raw.merchantPlace).toMatch(/^(cue|vpa)$/)
    })
  })
})
