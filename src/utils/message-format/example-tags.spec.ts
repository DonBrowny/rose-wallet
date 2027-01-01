import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import { extractWithTemplate } from '@/utils/pattern/extract-with-template'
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
      { text: 'Rs', start: 0, end: 2, joinsNext: false },
      { text: '480', start: 3, end: 6, joinsNext: false },
      { text: 'at', start: 8, end: 10, joinsNext: false },
      { text: 'SHOP.', start: 12, end: 17, joinsNext: false },
    ])
    expect(messageWords('   ')).toEqual([])
  })

  it('splits a word where punctuation joins two, and keeps numbers, dates and endings whole', () => {
    const texts = (body: string) => messageWords(body).map(({ text }) => text)
    expect(texts('VPA swiggy@ybl(UPI Ref)')).toEqual(['VPA', 'swiggy@ybl', '(UPI', 'Ref)'])
    expect(texts('INR250.00(12-08-26)')).toEqual(['INR250.00', '(12-08-26)'])
    expect(texts('Rs.250.00,AvlBal:Rs.1,000.00')).toEqual(['Rs.250.00,', 'AvlBal:', 'Rs.1,000.00'])
    expect(texts('a/c Bank: 18-08-26.')).toEqual(['a/', 'c', 'Bank:', '18-08-26.'])
    expect(messageWords('to:BLUE x').map(({ joinsNext }) => joinsNext)).toEqual([true, false, false])
    expect(messageWords('to:BLUE')[1]).toEqual({ text: 'BLUE', start: 3, end: 7, joinsNext: false })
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

  it('finds a merchant joined to the next word by punctuation', () => {
    const body = 'Rs.250.00 debited to VPA swiggy@ybl(UPI Ref No 4123)'
    expect(prefillTags(body, messageWords(body), { amount: 250, merchant: 'swiggy@ybl' })).toEqual({
      amount: 0,
      merchant: { from: 4, to: 4 },
    })
  })

  it('tags every word of a name the bank writes with more spaces', () => {
    const body = 'Rs.480.00 spent at DEMO  CAFE on 18-08-26'
    expect(prefillTags(body, messageWords(body), { amount: 480, merchant: 'DEMO CAFE' })).toEqual({
      amount: 0,
      merchant: { from: 3, to: 4 },
    })
    const broken = 'Rs.480.00 spent at DEMO\nCAFE on 18-08-26'
    expect(prefillTags(broken, messageWords(broken), { amount: 480, merchant: 'demo  cafe' }).merchant).toEqual({
      from: 3,
      to: 4,
    })
  })

  it('tags nothing in a message without the name', () => {
    const body = 'Rs.480.00 spent at DEMOCAFE on 18-08-26'
    expect(prefillTags(body, messageWords(body), { amount: 480, merchant: 'DEMO CAFE' })).toEqual({ amount: 0 })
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

describe('tapping a message with punctuation inside its words', () => {
  function templates(bodies: string[], typed: { amount: number; merchant: string }[]) {
    const tapped = bodies.map((body, index) => {
      const words = messageWords(body)
      const tags = prefillTags(body, words, {})
      const amount = words.findIndex(({ text }) => wordAmount(text) === typed[index].amount)
      const from = words.findIndex(({ text }) => text.startsWith(typed[index].merchant))
      const values = tagValues(body, words, { ...tags, amount, merchant: { from, to: from } })
      return { body, amount: values.amount!, merchant: values.merchant }
    })
    return {
      fromTaps: buildTemplateFromLabels(tapped),
      fromTyping: buildTemplateFromLabels(bodies.map((body, index) => ({ body, ...typed[index] }))),
    }
  }

  it('reads a UPI handle joined to the next word as typing it would', () => {
    const upi = (amount: string, vpa: string, ref: string) =>
      `Rs.${amount} debited from A/c XX4412 to VPA ${vpa}(UPI Ref No ${ref})`
    const { fromTaps, fromTyping } = templates(
      [upi('250.00', 'swiggy@ybl', '412345678901'), upi('99.00', 'zomato@icici', '412345678902')],
      [
        { amount: 250, merchant: 'swiggy@ybl' },
        { amount: 99, merchant: 'zomato@icici' },
      ]
    )
    expect(fromTaps).toEqual(fromTyping)
    expect(extractWithTemplate(fromTaps!.template, upi('40.00', 'blinkit@hdfc', '412345678903'))).toEqual({
      amount: 40,
      merchantRaw: 'blinkit@hdfc',
    })
  })

  it('reads an amount joined to a date as typing it would', () => {
    const joined = (amount: string, merchant: string) =>
      `INR${amount}(12-08-26) spent at ${merchant}. Avl bal INR1,000.00`
    const { fromTaps, fromTyping } = templates(
      [joined('250.00', 'CHAAYOS'), joined('75.50', 'DMART')],
      [
        { amount: 250, merchant: 'CHAAYOS' },
        { amount: 75.5, merchant: 'DMART' },
      ]
    )
    expect(fromTaps).toEqual(fromTyping)
    expect(fromTaps?.accuracy).toBe(1)
  })
})
