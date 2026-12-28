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
    'Pay again',
  ])('"%s" says none', (text) => {
    expect(statusIn(text)).toBeNull()
  })

  it('goes by what did not happen, and is not certain', () => {
    expect(statusIn('Completed', 'Payment failed')).toEqual(['failed', false, 'Payment failed'])
    expect(statusIn('Pending', 'Completed')).toEqual(['pending', false, 'Pending'])
  })
})
