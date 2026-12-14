import { sameTransactionQuestion } from './same-transaction-question'

describe('sameTransactionQuestion', () => {
  it('names the amount, merchant, day and where the row came from', () => {
    expect(
      sameTransactionQuestion({
        amount: 200,
        occurredAt: new Date(2026, 2, 3, 18, 5),
        source: 'statement',
        merchantName: 'Sunrise Dairy',
      })
    ).toBe('This looks like the ₹200 at Sunrise Dairy on 3 Mar from your statement. Same transaction?')
  })

  it('leaves out a missing merchant and keeps paise', () => {
    expect(
      sameTransactionQuestion({ amount: 99.5, occurredAt: new Date(2026, 11, 14), source: 'sms', merchantName: ' ' })
    ).toBe('This looks like the ₹99.50 on 14 Dec from another SMS. Same transaction?')
  })
})
