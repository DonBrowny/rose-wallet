import { messageParts } from './message-parts'

const tagged = (body: string, template: string) =>
  messageParts(body, template)
    .filter((part) => part.tag)
    .map(({ text }) => text)

describe('messageParts', () => {
  it('tags the amount as the message writes it, and the merchant', () => {
    expect(
      messageParts('Rs 2,140.00 spent on Card XX8891 at BIGBASKET.', 'Rs <AMT> spent on Card XX1234 at <MERCHANT>.')
    ).toEqual([
      { text: 'Rs ' },
      { text: '2,140.00', tag: 'amount' },
      { text: ' spent on Card XX8891 at ' },
      { text: 'BIGBASKET', tag: 'merchant' },
      { text: '.' },
    ])
  })

  it('tags the value itself, not the same text earlier in the message', () => {
    expect(
      messageParts(
        'HDFC Bank: A/c XX250 debited Rs.250 to Bank',
        'HDFC Bank: A/c XX4412 debited Rs.<AMT> to <MERCHANT>'
      )
    ).toEqual([
      { text: 'HDFC Bank: A/c XX250 debited Rs.' },
      { text: '250', tag: 'amount' },
      { text: ' to ' },
      { text: 'Bank', tag: 'merchant' },
    ])
  })

  it('tags a merchant of several words as the message spaces them', () => {
    expect(tagged('Paid Rs 50 to BLUE  TOKAI\nRef 12', 'Paid Rs <AMT> to <MERCHANT>\nRef 99')).toEqual([
      '50',
      'BLUE  TOKAI',
    ])
  })

  it('tags the amount alone when the format has no merchant', () => {
    expect(tagged('Rs 50 withdrawn', 'Rs <AMT> withdrawn')).toEqual(['50'])
  })

  it('tags nothing in a message the format cannot read', () => {
    const body = 'Rs 50 credited'
    expect(messageParts(body, 'Rs <AMT> debited')).toEqual([{ text: body }])
  })
})
