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
