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
})
