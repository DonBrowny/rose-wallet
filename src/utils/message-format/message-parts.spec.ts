import { messageParts } from './message-parts'

const body = 'Rs 2,140.00 spent on Card XX8891 at BIGBASKET'

describe('messageParts', () => {
  it('tags the amount as the message writes it, and the merchant', () => {
    expect(messageParts({ body, amount: 2140, merchant: 'BIGBASKET' })).toEqual([
      { text: 'Rs ' },
      { text: '2,140.00', tag: 'amount' },
      { text: ' spent on Card XX8891 at ' },
      { text: 'BIGBASKET', tag: 'merchant' },
    ])
  })

  it('tags nothing in a message the format cannot read', () => {
    expect(messageParts({ body })).toEqual([{ text: body }])
  })
})
