import { writtenReading, type WrittenLine } from '@/test-utils/written-reading'
import { findParty } from './find-party'

const partyIn = (lines: WrittenLine[], end = 600) => {
  const { merchant, received, ...rest } = findParty(writtenReading(lines).lines, end)
  return { ...rest, merchant: merchant?.text ?? null, received: received?.text ?? null }
}

describe('findParty', () => {
  it('reads the heading, also a name that starts with a number', () => {
    expect(partyIn([{ text: 'To 24 Seven Mart', y: 430 }])).toEqual({
      merchant: '24 Seven Mart',
      isMerchantCertain: true,
      direction: 'paid',
      isDirectionCertain: true,
      received: null,
    })
  })

  it('takes no heading from under the amount, and no "To UPI ID"', () => {
    expect(partyIn([{ text: 'To Asha', y: 900 }]).merchant).toBeNull()
    expect(partyIn([{ text: 'To UPI ID', y: 430 }]).merchant).toBeNull()
  })

  it('reads a name at its label without the UPI ID or the amount under it', () => {
    for (const under of ['asha@okaxis', '₹500', '+91 98765 43210']) {
      const lines = [
        { text: 'Paid to', y: 300, x: 80 },
        { text: 'Asha Traders', y: 350, x: 80 },
        { text: under, y: 400, x: 80 },
      ]
      expect(partyIn(lines)).toMatchObject({ merchant: 'Asha Traders', direction: 'paid' })
    }
  })

  it('reads a name beside its label', () => {
    const lines = [
      { text: 'Banking Name', y: 300, x: 80 },
      { text: 'Asha Traders', y: 300, x: 600 },
    ]
    expect(partyIn(lines).merchant).toBe('Asha Traders')
  })

  it('leaves the bank out of the name at the bank', () => {
    const lines = [{ text: 'To: ASHA TRADERS (Axis Bank)', y: 1600, x: 100 }]
    expect(partyIn(lines)).toMatchObject({ merchant: 'ASHA TRADERS', isMerchantCertain: false })
  })

  it.each(['Received', 'Money received', 'Received from Anjali Rao', 'You received ₹500'])(
    '"%s" is money received',
    (text) => {
      expect(partyIn([{ text, y: 400, x: 80 }])).toMatchObject({ direction: 'received', received: text })
    }
  )

  it('is not certain when the receipt says both', () => {
    const lines = [
      { text: 'To Asha', y: 430 },
      { text: 'Received', y: 900 },
    ]
    expect(partyIn(lines)).toMatchObject({ direction: 'received', isDirectionCertain: false })
  })
})
