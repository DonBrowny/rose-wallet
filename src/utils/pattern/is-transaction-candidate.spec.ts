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

  it('rejects transaction verbs without an amount', () => {
    expect(isTransactionCandidate('Your complaint has been received and will be processed')).toBeNull()
  })

  it('rejects empty input', () => {
    expect(isTransactionCandidate('')).toBeNull()
  })

  describe('money that plainly came in, also beside a money-out word (#271)', () => {
    it.each([
      'Dear Customer, Rs.345.00 is credited back to A/c XX4321 for UPI txn debited on 18-08-26. UPI Ref 987654321012',
      'Rs.212.00 credited to your A/C *4321 on 01/12/26 towards UPI txn paid to DEMO FLORIST. UPI Ref 500000000234',
      'Rs.345.00 transferred to your A/c XX1111 on 18-08-26 from DEMO USER. UPI Ref 987654321012',
      'Dear customer, Rs.7500 DEMO loan was successfully transferred to your registered bank account ending 0000 - DEMO',
      'Received Rs.345.00 in your A/c XX1111 sent by DEMO USER on 18-08-26. UPI Ref 987654321012',
      'Dear Customer, we have received a payment of INR 15000.00 for credit card ending 0000 on 02-JUL-26. Thank you for using DEMO credit card.',
    ])('is money in, and no completed spend: %s', (body) => {
      expect(isTransactionCandidate(body)).toBe('credit')
      expect(isCompletedSpend(body)).toBe(false)
    })

    it.each([
      'Confirmation! INR 1,234.00 credited to beneficiary A/c XX0000 for your NEFT on 25-Nov-26. Ref DEMO000000.',
      'DEMO BANK NEFT Transaction with reference number IN0000 for Rs. 2,500.00 has been credited to the beneficiary account on 21-08-26',
      'Your RTGS from DEMO BANK Ac with Ref No DEMO0000 of INR 12,345.00 has been credited to beneficiary Ac XXXX9999 on 21-08-26',
      'Your beneficiary DEMO PAYEE has received Rs. 12,345.00 transferred via NEFT UTR DEMO0000.',
    ])('is neither a spend nor money in when only the payee got it: %s', (body) => {
      expect(isTransactionCandidate(body)).toBeNull()
      expect(isCompletedSpend(body)).toBe(false)
    })

    it.each([
      'Thank you for using Debit Card XX0000 for Rs.345.00 at DEMO STORE on 18-08-26.',
      'ICICI Bank Acct XX321 debited for Rs 345.00 on 18-Aug-26; DEMO GROCER credited. UPI:987654321012.',
      'Your A/c XX0000 debited by Rs. 750.00 on 09/05/26; M/S DEMO MART credited. RRN 000000000001.',
      'Rs.2,000 withdrawn at DEMO ATM from A/c XX0000 on 18-08-26. Avl Bal Rs.5,000.00',
      'ATM withdrawal of Rs.2,000 from card **9876 at HDFC ATM MG ROAD',
      'Rs.345.00 debited from A/c XX4321 to A/c XX1111 on 18-08-26. UPI Ref 987654321012',
      'Your a/c no. XXXXXXXX0000 is debited for Rs.12345.00 on 01-01-26 and a/c XXXXXXXX credited (IMPS Ref no 600000000000).',
      'Rs.345.00 debited from A/c XX4321 on 18-08-26; amount has been credited. UPI Ref 987654321012',
      'Rs.500 debited from A/c XX1111 and credited to beneficiary A/c XX2222 on 18-08-26.',
      'Rs. 1,00,000.00 transferred to your PPF/SSY A/c No. XX0000 via DEMO Bank Online Banking.',
      'Rs 500 spent on card XX0000 at DEMO STORE. 10 reward points credited to your account.',
      'You spent Rs.1,500.00 on your HDFC card at AMAZON',
      'INR 201.00 debited from A/c XX0000 to SWIGGY on 18-Aug-26',
      // From the review of #307: a spend that also says where the money landed, cashback, and what may happen.
      'Rs.5000 sent via IMPS from a/c XX1234, credited to a/c XX5678 of RAMESH. Ref 1234',
      'Rs.500.00 sent from your HDFC Bank A/c XX1234 via UPI. Credited to RAMESH KUMAR account. Ref 1234',
      'Rs.500 paid via UPI from A/c XX1234 to SWIGGY. Credited to merchant account. Ref 1234',
      'Your account number ending with 1234 has been debited by Rs.500 and credited to RAMESH account.',
      'INR 500.00 spent on ICICI Bank Card XX1234 at AMAZON. Cashback of Rs.5 credited to your account',
      'Thank you for using HDFC Bank Card XX1234 for Rs.500.00 at AMAZON on 01-01-27. Refunds, if any, are credited to the card within 7 days.',
      'Thank you for using HDFC Bank Card XX1234 for Rs.500.00 at AMAZON on 01-01-27. Any refund shall be credited to your card.',
      'Rs 10000.00 transferred to your Savings A/c XX5678 from A/c XX1234 on 01-01-27',
      'Rs 5,000.00 transferred to your Mutual Fund A/c via NACH on 01-01-27.',
      // From round 2 of that review.
      'Rs.500 spent at ZOMATO with card XX1234. Refunds are credited to your card in 5-7 working days.',
      'Rs.500 spent at ZOMATO with card XX1234. Refunds get credited to your account in 5-7 days.',
      'Paid Rs.500.00 to PhonePe Wallet on 01-01-27. Rs.500.00 credited to your PhonePe wallet.',
      'Rs.500.00 paid to PhonePe Wallet. Rs.500.00 credited to your PhonePe wallet.',
      'Rs.2,000 withdrawn at DEMO ATM on 01-01-27. Avl bal credited to your a/c is Rs.5,000.00',
    ])('is still a spend when the money-in words are not plain: %s', (body) => {
      expect(isTransactionCandidate(body)).toBe('debit')
    })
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
