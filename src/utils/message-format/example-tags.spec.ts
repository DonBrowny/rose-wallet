import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import {
  activeField,
  canTag,
  merchantText,
  messageWords,
  prefillTags,
  tagValues,
  tapWord,
  wordAmount,
  type ExampleTags,
} from './example-tags'

const BODY =
  'HDFC Bank: Rs.480.00 debited from a/c XX4412 on 18-08-26 to BLUE TOKAI. Ref 55210934. Not you? Call 18002586161'
const WORDS = messageWords(BODY)
const at = (text: string) => WORDS.findIndex((word) => word.text === text)

describe('messageWords', () => {
  it('splits a message at its spaces and new lines, and says where each word stands', () => {
    expect(messageWords('Rs 480\n at  SHOP.')).toEqual([
      { text: 'Rs', start: 0, end: 2 },
      { text: '480', start: 3, end: 6 },
      { text: 'at', start: 8, end: 10 },
      { text: 'SHOP.', start: 12, end: 17 },
    ])
    expect(messageWords('   ')).toEqual([])
  })
})

describe('wordAmount', () => {
  it.each([
    ['Rs.480.00', 480],
    ['INR1,23,456.50', 123456.5],
    ['480,', 480],
    ['₹2,140.00.', 2140],
    ['XX4412', 4412],
  ])('reads %s as %s', (word, amount) => {
    expect(wordAmount(word)).toBe(amount)
  })

  it.each(['debited', '18-08-26', '18/08/2026', 'Rs.', '0.00'])('reads no amount in %s', (word) => {
    expect(wordAmount(word)).toBeUndefined()
  })
})

describe('tapWord', () => {
  const blue = at('BLUE')
  const tokai = at('TOKAI.')

  it('puts the amount on the tapped word', () => {
    expect(tapWord({ amount: 1 }, 'amount', 2)).toEqual({ amount: 2 })
  })

  it('joins a neighbouring merchant word, on either side', () => {
    const one = tapWord({}, 'merchant', blue)
    expect(one.merchant).toEqual({ from: blue, to: blue })
    expect(tapWord(one, 'merchant', tokai).merchant).toEqual({ from: blue, to: tokai })
    expect(tapWord({ merchant: { from: tokai, to: tokai } }, 'merchant', blue).merchant).toEqual({
      from: blue,
      to: tokai,
    })
  })

  it('takes the first or last word out, and clears a merchant of one word', () => {
    const both: ExampleTags = { merchant: { from: blue - 1, to: tokai } }
    expect(tapWord(both, 'merchant', blue - 1).merchant).toEqual({ from: blue, to: tokai })
    expect(tapWord(both, 'merchant', tokai).merchant).toEqual({ from: blue - 1, to: blue })
    expect(tapWord({ amount: 2, merchant: { from: blue, to: blue } }, 'merchant', blue)).toEqual({
      amount: 2,
      merchant: undefined,
    })
  })

  it('starts the merchant again from a word that is not next to it, or in its middle', () => {
    expect(tapWord({ merchant: { from: blue, to: tokai } }, 'merchant', 0).merchant).toEqual({ from: 0, to: 0 })
    expect(tapWord({ merchant: { from: blue - 1, to: tokai } }, 'merchant', blue).merchant).toEqual({
      from: blue,
      to: blue,
    })
  })
})

describe('canTag', () => {
  it('lets only a word with a number be the amount, and never a merchant word', () => {
    expect(canTag(WORDS, {}, 'amount', at('Rs.480.00'))).toBe(true)
    expect(canTag(WORDS, {}, 'amount', at('debited'))).toBe(false)
    expect(canTag(WORDS, {}, 'amount', at('18-08-26'))).toBe(false)
    expect(canTag(WORDS, { merchant: { from: at('XX4412'), to: at('XX4412') } }, 'amount', at('XX4412'))).toBe(false)
  })

  it('lets any word but the amount be the merchant', () => {
    expect(canTag(WORDS, { amount: 2 }, 'merchant', 3)).toBe(true)
    expect(canTag(WORDS, { amount: 2 }, 'merchant', 2)).toBe(false)
  })
})

describe('tagValues', () => {
  it('reads the amount from its word and the merchant from its words, without the punctuation around it', () => {
    const tags = { amount: at('Rs.480.00'), merchant: { from: at('BLUE'), to: at('TOKAI.') } }
    expect(tagValues(BODY, WORDS, tags)).toEqual({ amount: 480, merchant: 'BLUE TOKAI' })
    expect(tagValues(BODY, WORDS, {})).toEqual({ amount: undefined, merchant: undefined })
  })

  it('keeps the spacing of the message inside the merchant, and has no merchant of punctuation alone', () => {
    const body = 'Rs 5 to (A  B) - ok'
    const words = messageWords(body)
    expect(merchantText(body, words, { from: 3, to: 4 })).toBe('A  B')
    expect(tagValues(body, words, { merchant: { from: 5, to: 5 } }).merchant).toBeUndefined()
  })
})

describe('prefillTags', () => {
  it('finds the words of what the app read', () => {
    expect(prefillTags(BODY, WORDS, { amount: 480, merchant: 'blue tokai' })).toEqual({
      amount: at('Rs.480.00'),
      merchant: { from: at('BLUE'), to: at('TOKAI.') },
    })
  })

  it('leaves a value it cannot find untagged', () => {
    expect(prefillTags(BODY, WORDS, { amount: 999, merchant: 'SWIGGY' })).toEqual({ amount: undefined })
    expect(prefillTags(BODY, WORDS, { amount: 480, merchant: 'Unknown' })).toEqual({ amount: at('Rs.480.00') })
    expect(prefillTags(BODY, WORDS, {})).toEqual({ amount: undefined })
  })

  it('never makes the amount part of the merchant', () => {
    const body = 'Paid 480 480 STORE'
    expect(prefillTags(body, messageWords(body), { amount: 480, merchant: '480 STORE' })).toEqual({
      amount: 1,
      merchant: { from: 2, to: 3 },
    })
  })
})

describe('activeField', () => {
  it('is the picked field, else the first one not tagged', () => {
    expect(activeField({})).toBe('amount')
    expect(activeField({ amount: 1 })).toBe('merchant')
    expect(activeField({ amount: 1, merchant: { from: 2, to: 2 } })).toBeUndefined()
    expect(activeField({ amount: 1, merchant: { from: 2, to: 2 } }, 'amount')).toBe('amount')
  })
})

describe('a template built by tapping', () => {
  const samples = [
    BODY,
    'HDFC Bank: Rs.1,299.00 debited from a/c XX4412 on 19-08-26 to AMAZON PAY INDIA. Ref 55210990. Not you? Call 18002586161',
    'HDFC Bank: Rs.75.50 debited from a/c XX4412 on 20-08-26 to CHAAYOS. Ref 55211002. Not you? Call 18002586161',
  ]
  const typed = [
    { amount: 480, merchant: 'BLUE TOKAI' },
    { amount: 1299, merchant: 'AMAZON PAY INDIA' },
    { amount: 75.5, merchant: 'CHAAYOS' },
  ]

  it('equals the one built from the same values typed', () => {
    const tapped = samples.map((body, index) => {
      const words = messageWords(body)
      const amount = words.findIndex(({ text }) => text.startsWith('Rs.'))
      const merchant = typed[index].merchant.split(' ')
      const from = words.findIndex(({ text }) => text.replace(/\.$/, '') === merchant[0])
      return { body, ...tagValues(body, words, { amount, merchant: { from, to: from + merchant.length - 1 } }) }
    })

    const fromTaps = buildTemplateFromLabels(
      tapped.map(({ body, amount, merchant }) => ({ body, amount: amount!, merchant }))
    )
    const fromTyping = buildTemplateFromLabels(samples.map((body, index) => ({ body, ...typed[index] })))
    expect(fromTaps).toEqual(fromTyping)
    expect(fromTaps?.accuracy).toBe(1)
  })
})
