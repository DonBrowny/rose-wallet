import { writtenLine } from '@/test-utils/written-reading'
import { findStatus } from './find-status'

const statusIn = (...texts: string[]) => {
  const found = findStatus(texts.map((text, i) => writtenLine({ text, y: 100 + i * 80 })))
  return found && [found.status, found.isCertain, found.text.text]
}

describe('findStatus', () => {
  it.each([
    ['Completed', 'completed'],
    // The icon before it is read as a letter.
    ['a Paid', 'completed'],
    ['Payment Successful', 'completed'],
    ['Payment of 245 completed', 'completed'],
    ['Payment failed', 'failed'],
    ['Declined', 'failed'],
    ['Your payment was not completed.', 'failed'],
    ['Payment could not be completed', 'failed'],
    ['Transaction declined by bank', 'failed'],
    ['Payment not yet completed', 'pending'],
    ['Payment yet to be completed', 'pending'],
    ['Transaction is pending', 'pending'],
    ['Processing', 'pending'],
  ])('"%s"', (text, status) => {
    expect(statusIn(text)).toEqual([status, true, text])
  })

  it.each([
    'Payment initiated by Asha Verma',
    'If the payment fails, it will be refunded',
    'Payment may be declined',
    'To Pending Orders Cafe',
    'Payment complete in 3 days',
    'Payment successful soon',
    'Pay again',
  ])('"%s" says none', (text) => {
    expect(statusIn(text)).toBeNull()
  })

  it('is not certain of a completed one when any line speaks of trouble, also in the middle of a sentence', () => {
    for (const text of [
      'Refund initiated',
      'Bank is processing the payment',
      'It was not',
      'Try again',
      "It didn't work",
      'Payment timed out',
      'Money will be credited back',
      'Money sent back',
      'Payment under review',
      'Something went wrong',
      'Payment is taking longer than usual',
      'Transaction error',
      'Payment blocked',
      'Chargeback completed',
    ]) {
      expect(statusIn('Completed', text)).toEqual(['completed', false, 'Completed'])
    }
    expect(statusIn('Completed', 'Payment failed. Money will be refunded')?.slice(0, 2)).toEqual(['failed', false])
  })

  it('goes by what did not happen, and is not certain', () => {
    expect(statusIn('Completed', 'Payment failed')).toEqual(['failed', false, 'Payment failed'])
    expect(statusIn('Pending', 'Completed')).toEqual(['pending', false, 'Pending'])
  })
})
