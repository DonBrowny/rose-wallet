import { isCompletedSpend, isTransactionCandidate } from './is-transaction-candidate'

describe('isTransactionCandidate', () => {
  it('detects completed debits', () => {
    expect(isTransactionCandidate('Rs.250 debited from a/c **1234 to VPA swiggy@icici')).toBe('debit')
    expect(isTransactionCandidate('You spent Rs.1,500.00 on your HDFC card at AMAZON')).toBe('debit')
    expect(isTransactionCandidate('ATM withdrawal of Rs.2,000 from card **9876 at HDFC ATM MG ROAD')).toBe('debit')
  })

  it('detects completed credits', () => {
    expect(isTransactionCandidate('INR 5,000 credited to your a/c **1234 salary for Jul')).toBe('credit')
    expect(isTransactionCandidate('Refund of Rs.399 received in your account')).toBe('credit')
  })

  it('rejects OTP messages', () => {
    expect(isTransactionCandidate('123456 is your OTP for transaction. Do not share it with anyone.')).toBeNull()
  })

  it('rejects promos even with an amount', () => {
    expect(isTransactionCandidate('Flat 50% off! Order now for just Rs.99. T&C apply.')).toBeNull()
  })

  it('rejects balance alerts', () => {
    expect(isTransactionCandidate('Avl Bal in a/c **1234 is Rs.5,000.00 as on 15-08-25')).toBeNull()
  })

  it('rejects failed transactions', () => {
    expect(isTransactionCandidate('Your payment of Rs.250 failed. Amount will be reversed in 3 days.')).toBeNull()
  })

  it('rejects future and scheduled payments', () => {
    expect(isTransactionCandidate('Rs.999 will be debited from your a/c on 01-09-25 towards autopay')).toBeNull()
    expect(isTransactionCandidate('Your credit card bill of Rs.12,000 is due on 05-09-25')).toBeNull()
    expect(isTransactionCandidate('Rs.499 will be auto debited from your a/c for NETFLIX')).toBeNull()
    expect(isTransactionCandidate('Rs.499 will be auto-debited from your a/c for NETFLIX')).toBeNull()
    expect(isTransactionCandidate('Rs.499 will be automatically charged to your card')).toBeNull()
  })

  it.each([
    'Rs.299 debited from a/c XX0000 for NETFLIX on 01-Dec. Next payment will be auto debited on 01-Jan.',
    'Rs.299 paid to NETFLIX on 01-Dec-26. The next Rs.299 will be auto-debited on 01-Jan-27.',
    'You spent Rs.299 at NETFLIX. Your plan will be automatically charged each month.',
  ])('takes %p, a finished payment that names the next one, but a scan leaves it to the user', (body) => {
    expect(isTransactionCandidate(body)).toBe('debit')
    expect(isCompletedSpend(body)).toBe(false)
  })

  describe('other wordings of money out (#269)', () => {
    it.each([
      'Dear Customer, Acct XXXX0000 Dr. INR 7.00 on 13/09/26 to ASHA RAO; UPI: 400000000001; Bal INR 8,018.54.',
      'Alert! Your Quokka Bank A/c No. X0000 has been Dr with INR 12,345.00 on 16-NOV-2026 for ABCD0000. Avl Bal: INR 1,000.00.',
      'Rs.230.00 Dr. from A/C XXXXXX1234 and Cr. to example@okbank. Ref:400000000002. AvlBal:Rs618.85',
      'Dr INR 1,234.00 - Quokka A/c X0000 25-NOV-2026 NEFT DR-QUOK000000000 -SAMPLE PAYEE Bal INR 0.00',
      'Quokka creditcard xxxxx0000 used at SampleMerchant Store for INR 100.00 on 01/07/26.Limit Rs 99999.99 Due Rs 5000.00.',
      'Quokka Credit Card xx0000 used at SampleMerchant Store for INR 100.00 on 01/08/26. Avl limit INR 99999.99; due INR 5000.00.',
      'Dear Customer, transaction number 400000000003 for Rs.100.00 by Quokka Debit Card X0000 done at SAMPLE MART on 19Aug26.',
      'Txn Rs.100.00\nOn Quokka Bank Card 0000\nAt sample.vpa@okbank\nby UPI 400000000004\nOn 23-05',
      'Your A/c XX0000 has a debit by transfer of Rs 500.00 on 12-05-26. Avl Bal Rs 1,000.00',
    ])('takes %p as money out', (body) => {
      expect(isTransactionCandidate(body)).toBe('debit')
    })

    it.each([
      'Quokka Bank A/c *0000 Debited Rs:151.00 on 25-08-2026 by Mob Bk ref no 400000000005, Fvg: ASHA RAO',
      'INR.1,000.00 debited from A/c XX0000 to SWIGGY on 18-Aug-26',
    ])('takes an amount written %p', (body) => {
      expect(isTransactionCandidate(body)).toBe('debit')
      expect(isCompletedSpend(body)).toBe(true)
    })

    it('reads the same messages as before', () => {
      expect(isTransactionCandidate('Rs.250 debited from a/c **1234 to VPA swiggy@icici')).toBe('debit')
      expect(isTransactionCandidate('INR 5,000 credited to your a/c **1234 salary for Jul')).toBe('credit')
      expect(isTransactionCandidate('Avl Bal in a/c **1234 is Rs.5,000.00 as on 15-08-25')).toBeNull()
    })

    it.each([
      "You've received a reversal of your transaction of Rs. 100.00 done at SAMPLE MART on your Quokka card XX0000.",
      'Rs.500 credited by Dr. ASHA RAO to your A/c XX0000',
      'Acct XX0000 credited with INR 500.00 from Dr. ASHA RAO',
    ])('keeps %p as money in: the words for money in count first', (body) => {
      expect(isTransactionCandidate(body)).toBe('credit')
    })

    it.each([
      'Acct XXXX1234 Cr. INR 500.00 on 01/12/26 from ASHA RAO; UPI: 400000000006; Bal INR 8,018.54 Dr.',
      'Loan A/c XX1234: outstanding Rs 2,50,000.00 Dr as on 01-12-26.',
      'Avl Bal in A/c XX1234 is INR 12,000.00 Dr as on 01-12-26.',
      'Clear Bal of A/c XX1234: Rs 5,432.10 Dr. -Quokka Bank',
      'Your OD A/c XX1234 balance is Dr INR 3,000.00 on 01-12-26.',
      'Loan A/c XX1234 o/s Rs.75,000.00 Dr on 01-12-26.',
    ])('takes no balance of an overdraft or a loan written with Dr as money out: %p', (body) => {
      expect(isTransactionCandidate(body)).toBeNull()
      expect(isCompletedSpend(body)).toBe(false)
    })

    it.each([
      'OTP for Txn Rs.2,500.00 On Quokka Bank Card 1234 At SAMPLE SHOP is 000000. Do not share it.',
      '000000 is the OTP for Rs.2,500.00 Dr. from A/c XX1234 to SAMPLE SHOP.',
      'One time password for Card XX1234 used at SAMPLE SHOP for INR 2,500.00 is 000000.',
    ])('takes no OTP in these wordings as money out: %p', (body) => {
      expect(isTransactionCandidate(body)).toBeNull()
      expect(isCompletedSpend(body)).toBe(false)
    })

    it.each([
      'Your Quokka card XX0000 can now be used at any shop abroad. Spend Rs.5,000 to earn rewards.',
      'Dear Dr. ASHA RAO, your appointment fee is Rs.500.',
      'Your card XX0000 txn of Rs.2,000 at SAMPLE MART was declined.',
      'Txn of Rs.2,000 on card XX0000 at SAMPLE MART failed.',
    ])('refuses %p', (body) => {
      expect(isTransactionCandidate(body)).toBeNull()
    })
  })

  describe('a payment to come beside a finished debit (#269)', () => {
    it.each([
      'Your account XXXXXXX0000 debited with Rs. 12345 on 03-05-26 and account XXXXXXX0001/Customer will be credited.',
      'Rs.299 debited from a/c XX0000 towards autopay for NETFLIX on 01-Dec-26.',
      'INR 1,000.00 spent on card XX0000 at SAMPLE MART. Total Amount Due: INR 5,000.00.',
      'Rs 500 has been deducted from a/c XX0000 as per standing instruction to SAMPLE FUND.',
      'Rs.2,000 withdrawn from a/c XX0000. Cashback of Rs.20 will be credited in 3 days.',
      'Quokka Credit Card xx0000 used at SAMPLE MART for INR 100.00 on 01/12/26. Total due INR 5,000.00.',
      'Rs.230.00 Dr. from A/C XX1234 towards autopay for SAMPLE MUSIC.',
    ])('takes %p as money out, and a scan leaves it to the user', (body) => {
      expect(isTransactionCandidate(body)).toBe('debit')
      expect(isCompletedSpend(body)).toBe(false)
    })

    it.each([
      'Your Quokka Card XX0000 statement: Total Amount Due Rs.5,000.00, Min Amount Due Rs.250.00. Ignore if paid.',
      'Total Amount Due Rs.5,000.00 on your card XX0000. Pay now to avoid charges. Ignore if paid.',
      'Your credit card bill of Rs.4,000 has been paid successfully via autopay.',
      'Rs.999 will be auto-debited from your a/c XX0000 on 05-01-27.',
      'Rs.941.00 will be deducted on 04/07/26 for SAMPLE FINANCIAL SERVICES mandate. Maintain Balance',
      'Rs.500 will be credited to your a/c XX0000 on 05-01-27.',
      'Autopay of Rs.199 set up for SAMPLE MUSIC on card XX0000.',
      'Standing instruction of Rs.5,000 to SAMPLE FUND registered on a/c XX0000.',
      'Card XX0000 statement: Total Amount Due Rs.5,000.00. Thank you for the card used at many shops. Ignore if paid.',
      'Card XX0000: Total Amount Due: Rs 5,000.00 Dr. Ignore if paid.',
      'Rs.500 will be debited on 05-01-27. Rs.500 was debited last month under standing instruction.',
    ])('refuses %p', (body) => {
      expect(isTransactionCandidate(body)).toBeNull()
    })
  })

  it('rejects transaction verbs without an amount', () => {
    expect(isTransactionCandidate('Your complaint has been received and will be processed')).toBeNull()
  })

  it('rejects empty input', () => {
    expect(isTransactionCandidate('')).toBeNull()
  })
})

describe('isCompletedSpend', () => {
  const debit = 'INR 201.00 debited from A/c XX0000 to SWIGGY on 18-Aug-26'

  it('is true for money that was spent, also when it says who was credited', () => {
    expect(isCompletedSpend(`${debit}. UPI Ref 987654321012`)).toBe(true)
    expect(isCompletedSpend('ICICI Bank Acct XX000 debited for Rs 90.00 on 18-Aug-26; SWIGGY credited.')).toBe(true)
    expect(isCompletedSpend(`${debit}. Not you? SMS BLOCK 0000 to 5550100 to cancel the card.`)).toBe(true)
  })

  it.each([
    'has been reversed',
    'was refunded',
    'was cancelled',
    'was canceled',
    'is pending',
    'is on hold',
    'was declined',
    'has failed',
    'due to failure at the merchant',
    'was not successful',
    'has not been processed',
    'timed out',
    'is in process',
    'has been initiated',
    'was requested',
    'was returned',
  ])('is false for a debit that %s', (more) => {
    expect(isCompletedSpend(`${debit} ${more}. UPI Ref 987654321012`)).toBe(false)
  })

  it.each([
    'Rs.250 will be debited from a/c XX0000 for SWIGGY on 18-Aug-26',
    'Rs.250 to be debited from a/c XX0000 for SWIGGY on 18-Aug-26',
    'SWIGGY requested Rs.250 to be paid from a/c XX0000',
    'Rs.250 credited to a/c XX0000 from SWIGGY',
    'Reversal of Rs.250 debited from a/c XX0000',
  ])('is false for %p', (body) => {
    expect(isCompletedSpend(body)).toBe(false)
  })
  const FOOTERS = [
    'If not initiated by you, call 00000000000.',
    'If this was not requested by you, SMS BLOCK 0000 to 5550100.',
    'If you have not initiated this transaction, call 00000000000.',
    'Bank never requests OTP, PIN or CVV.',
    'For cancellation or refund queries call 00000000000.',
    'For any refund/cancellation related query, visit the branch.',
  ]

  it.each(FOOTERS)(
    'is true with the standing advice %p, and false when the payment came back all the same',
    (footer) => {
      expect(isCompletedSpend(`${debit}. ${footer}`)).toBe(true)
      expect(isCompletedSpend(`${debit} was cancelled. ${footer}`)).toBe(false)
      expect(isCompletedSpend(`${debit} has been reversed. ${footer}`)).toBe(false)
      expect(isCompletedSpend(`Refund of INR 201.00 debited from A/c XX0000 is initiated. ${footer}`)).toBe(false)
    }
  )

  it.each([
    'not initiated yet',
    'was initiated by you',
    'was requested by you',
    'for refund of order 12',
    'for cancellation of order 12',
  ])('is false for a debit that %s: that is not advice', (more) => {
    expect(isCompletedSpend(`${debit} ${more}`)).toBe(false)
  })

  describe('with a word of doubt in the merchant’s name', () => {
    const at = (merchant: string, more = '') => `INR 201.00 debited from A/c XX0000 to ${merchant} on 18-Aug-26${more}.`

    it.each(['The Returned Soldier Cafe', 'CANCELLED PLANS BAR', 'Pending (Books) Store'])('is true at %s', (name) => {
      expect(isCompletedSpend(at(name), name)).toBe(true)
      expect(isCompletedSpend(at(name).replace(/ /g, '  '), name)).toBe(true)
      expect(isCompletedSpend(at(name, ' has been reversed'), name)).toBe(false)
      expect(isCompletedSpend(at(name, ' was returned'), name)).toBe(false)
      expect(isCompletedSpend(at(name, ' is pending'), name)).toBe(false)
      expect(isCompletedSpend(at(name, '; the payment failed'), name)).toBe(false)
    })

    it.each([
      'SWIGGY has been reversed',
      'SWIGGY was returned today',
      'SWIGGY CANCELLED',
      'Returned',
      'REFUND SWIGGY',
      'SWIGGY REVERSAL DESK',
      'SWIGGY failed pending review',
    ])('waits when the name read is %p: it may say what happened to the payment', (name) => {
      expect(isCompletedSpend(at(name), name)).toBe(false)
    })
  })
})
