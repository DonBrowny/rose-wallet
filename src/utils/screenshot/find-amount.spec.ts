import { asOneWord, writtenAmount, writtenLine, writtenReading, type SignAs } from '@/test-utils/written-reading'
import type { ImageLine } from '@/types/read-image'
import { findAmount } from './find-amount'

const LABELS = [
  { text: 'To Asha Traders', y: 430 },
  { text: 'Completed', y: 1010 },
  { text: '14 Nov 2026, 4:05 pm', y: 1130 },
  { text: 'Axis Bank 4321', y: 1310, x: 270 },
  { text: 'UPI reference number', y: 1470, x: 106 },
  { text: '609218852764', y: 1540, x: 106 },
]

const amountOf = (...lines: ImageLine[]) => {
  const found = findAmount(writtenReading([...LABELS, ...lines]))
  return found && { value: found.value, isCertain: found.isCertain }
}
const amountAs = (amount: string, sign: SignAs, confidence?: number | null) =>
  amountOf(writtenAmount(amount, sign, { y: 600, confidence }))

describe('findAmount', () => {
  it.each([
    ['45', 45],
    ['260', 260],
    ['7,340', 7340],
    ['3,000', 3000],
    ['1,248.50', 1248.5],
    ['1,25,000', 125000],
    ['9,75,250.75', 975250.75],
  ])('is certain of ₹%s when the sign was left out: the first digit is far too wide', (text, value) => {
    expect(amountAs(text, 'left out')).toEqual({ value, isCertain: true })
  })

  it.each(['7', '2'])('takes a sign that was read as %s off, and is not certain', (character) => {
    const sign = { character, confidence: 0.15 }
    expect(amountAs('430.00', sign)).toEqual({ value: 430, isCertain: false })
    expect(amountAs('45', sign)).toEqual({ value: 45, isCertain: false })
    expect(amountAs('1,248.50', sign)).toEqual({ value: 1248.5, isCertain: false })
    expect(amountAs('1,25,000', sign)).toEqual({ value: 125000, isCertain: false })
  })

  it('keeps a first 7 or 2 that is the amount’s own', () => {
    expect(amountAs('75', 'left out')).toEqual({ value: 75, isCertain: true })
    expect(amountAs('260', 'left out')).toEqual({ value: 260, isCertain: true })
  })

  it('sees at a missing comma that the first digit is the sign, also with full confidence or none', () => {
    expect(amountAs('430.00', { character: '7', confidence: 0.95 })).toEqual({ value: 430, isCertain: false })
    expect(amountAs('430.00', { character: '7' }, null)).toEqual({ value: 430, isCertain: false })
  })

  it('is not certain when neither the width nor the confidence shows where the sign went', () => {
    expect(amountAs('45', { character: '7', confidence: 0.95 })).toEqual({ value: 745, isCertain: false })
    expect(amountAs('450', 'gone')).toEqual({ value: 450, isCertain: false })
  })

  it('takes no digit for too wide only because the last one is cut, or because all are wide', () => {
    const line = writtenAmount('45', { character: '7', confidence: 0.95 }, { y: 600 })
    const widths = (...wide: number[]) => {
      let x = 1080 / 2 - wide.reduce((sum, width) => sum + width) / 2
      const characters = line.words[0].characters.map((character, i) => {
        const box = { ...character.box, x, width: wide[i] }
        x += wide[i]
        return { ...character, box }
      })
      return amountOf(asOneWord(line, characters))
    }
    // As narrow as the last digit of Google Pay's amounts often is.
    expect(widths(80, 30, 25)).toEqual({ value: 745, isCertain: false })
    expect(widths(100, 95, 95)).toEqual({ value: 745, isCertain: false })
    // The same with the sign in the first box.
    expect(widths(180, 60, 60)).toEqual({ value: 745, isCertain: true })
  })

  it.each(['F', 'z', '%', '?', '€'])('leaves out a sign that was read as %s, and is not certain', (character) => {
    expect(amountAs('1,250', { character, confidence: 0.9 })).toEqual({ value: 1250, isCertain: false })
  })

  it('is certain of an amount whose sign was read', () => {
    expect(amountAs('5', { character: '₹', confidence: 0.9 })).toEqual({ value: 5, isCertain: true })
    expect(amountAs('1,250', { character: '₹', confidence: 0.3 })).toEqual({ value: 1250, isCertain: false })
  })

  it.each(['5', '1', '11', '1,111'])('is not certain of ₹%s: no other digit shows how wide one is', (text) => {
    expect(amountAs(text, 'left out')).toEqual({ value: Number(text.replace(',', '')), isCertain: false })
  })

  it('is not certain without a confidence, or without the characters', () => {
    expect(amountAs('1,250', 'left out', null)).toEqual({ value: 1250, isCertain: false })
    const line = writtenAmount('1,250', 'left out', { y: 600 })
    expect(amountOf({ ...line, words: [{ ...line.words[0], characters: [] }] })).toEqual({
      value: 1250,
      isCertain: false,
    })
  })

  it('is not certain when the model doubts any of its characters', () => {
    const line = writtenAmount('1,250', 'left out', { y: 600 })
    const { characters } = line.words[0]
    for (let at = 0; at < characters.length; at++) {
      const read = characters.map((character, i) => (i === at ? { ...character, confidence: 0.4 } : character))
      expect(amountOf(asOneWord(line, read))?.isCertain).toBe(false)
    }
  })

  it('reads a zero that became the letter O, and is not certain', () => {
    const line = writtenAmount('500', 'left out', { y: 600 })
    const read = line.words[0].characters.map((each, i) => (i === 2 ? { ...each, text: 'O' } : each))
    expect(amountOf(asOneWord(line, read))).toEqual({ value: 500, isCertain: false })
  })

  it('compares it with "Payment of … completed"', () => {
    const large = writtenAmount('45', 'left out', { y: 600 })
    const again = (text: string) => writtenLine({ text, y: 1390, x: 210, height: 44 })
    // Here the sign became a 2.
    const [payment, of, amount, completed] = again('Payment of 245 completed').words
    const [first, ...others] = amount.characters
    const misread = { ...amount, characters: [{ ...first, confidence: 0.1 }, ...others] }
    const agreeing = { ...again('Payment of 245 completed'), words: [payment, of, misread, completed] }
    expect(amountOf(large, agreeing)).toEqual({ value: 45, isCertain: true })
    expect(amountOf(large, again('Payment of ₹46 completed'))).toEqual({ value: 45, isCertain: false })
    // Without the large one it is only a guess.
    expect(amountOf(agreeing)).toEqual({ value: 45, isCertain: false })
  })

  it('takes no other number for it', () => {
    expect(amountOf()).toBeNull()
    expect(amountOf(writtenLine({ text: '9:41', y: 30, x: 40 }), writtenLine({ text: '85', y: 30, x: 980 }))).toBeNull()
    expect(amountOf(writtenLine({ text: 'Pay ₹500 again', y: 850 }))).toBeNull()
    expect(amountOf(writtenLine({ text: '+91 98765 43210', y: 500 }))).toBeNull()
  })

  it('is not certain of one of two', () => {
    const [one, other] = [600, 800].map((y) => writtenAmount(y === 600 ? '450' : '520', 'left out', { y }))
    expect(amountOf(one, other)?.isCertain).toBe(false)
  })

  it('guesses at one in a sentence', () => {
    expect(amountOf(writtenLine({ text: 'You paid ₹1,250.50 to Asha', y: 600 }))).toEqual({
      value: 1250.5,
      isCertain: false,
    })
  })
})

// Every way that is known, or that can be thought of, to read an amount wrong. The value may then be a wrong guess, but
// never a certain one.
describe('a wrong amount is never certain', () => {
  const WHOLE = ['1', '5', '7', '9', '11', '15', '45', '71', '90', '99', '100', '111', '260', '711', '777', '1,000']
  const LARGE = ['1,111', '1,375', '3,000', '7,340', '12,500', '71,111', '75,000', '1,00,000', '1,25,000', '7,77,777']
  const AMOUNTS = [...WHOLE, ...LARGE].flatMap((amount) => [amount, `${amount}.00`, `${amount}.50`])
  const numberOf = (amount: string) => Number(amount.replace(/,/g, ''))

  function expectNoWrongOne(amount: string, line: ImageLine) {
    const found = amountOf(line)
    if (found?.isCertain) expect([line.text, found.value]).toEqual([line.text, numberOf(amount)])
  }

  it.each(AMOUNTS)('₹%s with its sign read as any digit, however sure', (amount) => {
    for (const character of '0123456789') {
      for (const confidence of [undefined, 0.05, 0.25, 0.49, 0.6, 0.99]) {
        expectNoWrongOne(amount, writtenAmount(amount, { character, confidence }, { y: 600 }))
      }
    }
  })

  it.each(AMOUNTS)('₹%s with a digit left out', (amount) => {
    for (const sign of ['left out', 'gone'] as const) {
      const line = writtenAmount(amount, sign, { y: 600 })
      const { characters } = line.words[0]
      characters.forEach(({ text }, at) => {
        if (characters.length < 2 || !/\d/.test(text)) return
        // Its place goes with it, or it goes to the character before or after it.
        const rest = characters.filter((_, i) => i !== at)
        expectNoWrongOne(amount, asOneWord(line, rest))
        const beside = at === 0 ? 0 : at - 1
        const from = Math.min(characters[at].box.x, rest[beside].box.x)
        const to = Math.max(...[characters[at], rest[beside]].map(({ box }) => box.x + box.width))
        const wider = { ...rest[beside], box: { ...rest[beside].box, x: from, width: to - from } }
        const merged = rest.with(beside, wider)
        expectNoWrongOne(amount, asOneWord(line, merged))
        // And the comma of the thousands with it.
        const withoutComma = merged.filter((character, i) => i === 0 || character.text !== ',')
        expectNoWrongOne(amount, asOneWord(line, withoutComma))
      })
    }
  })
})
