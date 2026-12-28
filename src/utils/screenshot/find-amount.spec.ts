import {
  across,
  lineOf,
  writtenAmount,
  writtenLine,
  writtenReading,
  type AmountPlace,
  type DrawnApp,
  type SignAs,
} from '@/test-utils/written-reading'
import type { ImageCharacter, ImageLine } from '@/types/read-image'
import { findAmount } from './find-amount'

const LABELS = [
  { text: 'To Asha Traders', y: 430 },
  { text: 'Completed', y: 1010 },
  { text: '14 Nov 2026, 4:05 pm', y: 1130 },
  { text: 'Axis Bank 4321', y: 1310, x: 270 },
  { text: 'UPI reference number', y: 1470, x: 106 },
  { text: '609218852764', y: 1540, x: 106 },
].map(writtenLine)

function amountIn(app: DrawnApp | 'unknown', lines: ImageLine[]) {
  const found = findAmount(writtenReading([...LABELS, ...lines]), app)
  return found && { value: found.value, isCertain: found.isCertain }
}
const amountOf = (...lines: ImageLine[]) => amountIn('gpay', lines)
const amountAs = (amount: string, sign: SignAs, confidence: AmountPlace['confidence'] = 0.9, app: DrawnApp = 'gpay') =>
  amountIn(app, [writtenAmount(app, amount, sign, { y: 600, confidence })])

const numberOf = (amount: string) => Number(amount.replace(/,/g, ''))

describe('findAmount', () => {
  it.each(['45', '75', '100', '117', '260', '1,250', '7,340', '11,375', '12,500', '1,25,000'])(
    'is certain of ₹%s when the sign was left out',
    (amount) => {
      expect(amountAs(amount, 'left out')).toEqual({ value: numberOf(amount), isCertain: true })
      expect(amountAs(`${amount}.50`, 'left out', 0.9, 'bhim')).toEqual({
        value: numberOf(amount) + 0.5,
        isCertain: true,
      })
    }
  )

  it.each(['7', '2'])('takes a sign that was read as %s off, and is not certain', (character) => {
    const sign = { character, confidence: 0.15 }
    for (const amount of ['45', '1,250', '1,25,000']) {
      expect(amountAs(amount, sign)).toEqual({ value: numberOf(amount), isCertain: false })
      expect(amountAs(`${amount}.00`, sign, 0.9, 'bhim')).toEqual({ value: numberOf(amount), isCertain: false })
    }
  })

  it('sees at a missing comma that the first digit is the sign, also with full confidence or none', () => {
    expect(amountAs('430.00', { character: '7', confidence: 0.95 })).toEqual({ value: 430, isCertain: false })
    expect(amountAs('430.00', { character: '7' }, null)).toEqual({ value: 430, isCertain: false })
  })

  it('is not certain when neither the width nor the confidence shows where the sign went', () => {
    expect(amountAs('45', { character: '7', confidence: 0.95 })).toEqual({ value: 745, isCertain: false })
    expect(amountAs('450', 'gone')).toEqual({ value: 450, isCertain: false })
  })

  it('is not certain of a sign read as a digit whose box reaches into the next one', () => {
    // Its box alone looks as if a sign were in it, and its confidence is not low.
    const [first, second, third] = writtenAmount('gpay', '45', { character: '2', confidence: 0.55 }, { y: 600 })
      .words[0].characters
    const wide = { ...first, box: { ...first.box, width: 105 } }
    expect(amountOf(lineOf([wide, second, third]))).toEqual({ value: 245, isCertain: false })
    const narrow = [second, third].map((each) => ({ ...each, box: { ...each.box, x: each.box.x + 20, width: 55 } }))
    expect(amountOf(lineOf([wide, ...narrow]))).toEqual({ value: 245, isCertain: false })
  })

  it('takes no digit for too wide only because the last one is cut, or because all are wide', () => {
    const { characters } = writtenAmount('gpay', '45', 'left out', { y: 600 }).words[0]
    const [first, last] = characters
    const [from, end] = [first.box.x, last.box.x + last.box.width]
    const split = (at: number, after: number) =>
      amountOf(
        lineOf([
          { ...first, box: { ...first.box, width: at } },
          { ...last, box: { ...last.box, x: end - after, width: after } },
        ])
      )
    expect(end - from).toBeGreaterThan(200)
    expect(split(80, 25)).toEqual({ value: 45, isCertain: false })
    expect(split(100, 90)).toEqual({ value: 45, isCertain: false })
    expect(split(150, 60)).toEqual({ value: 45, isCertain: true })
  })

  it.each(['F', 'z', '%', '?', '€'])('leaves out a sign that was read as %s, and is not certain', (character) => {
    expect(amountAs('1,250', { character, confidence: 0.9 })).toEqual({ value: 1250, isCertain: false })
  })

  it('is certain of an amount whose sign was read', () => {
    expect(amountAs('5', { character: '₹', confidence: 0.9 })).toEqual({ value: 5, isCertain: true })
    expect(amountAs('1,250', { character: '₹', confidence: 0.3 })).toEqual({ value: 1250, isCertain: false })
  })

  it.each(['5', '1', '11', '111'])('is not certain of ₹%s: no other digit shows how wide one is', (amount) => {
    expect(amountAs(amount, 'left out')).toEqual({ value: numberOf(amount), isCertain: false })
  })

  it('is not certain without a confidence, without the characters, or in an app whose digits are not known', () => {
    expect(amountAs('1,250', 'left out', null)).toEqual({ value: 1250, isCertain: false })
    const line = writtenAmount('gpay', '1,250', 'left out', { y: 600 })
    expect(amountOf({ ...line, words: [{ ...line.words[0], characters: [] }] })?.isCertain).toBe(false)
    expect(amountIn('unknown', [line])).toEqual({ value: 1250, isCertain: false })
    // Google Pay's digits are not BHIM's.
    expect(amountIn('bhim', [line])?.isCertain).toBe(false)
  })

  it('is not certain when the model doubts any of its characters', () => {
    const { characters } = writtenAmount('gpay', '1,250', 'left out', { y: 600 }).words[0]
    for (let at = 0; at < characters.length; at++) {
      const read = characters.map((character, i) => (i === at ? { ...character, confidence: 0.4 } : character))
      expect(amountOf(lineOf(read))?.isCertain).toBe(false)
    }
  })

  it('reads a zero that became the letter O, and is not certain', () => {
    const { characters } = writtenAmount('gpay', '500', 'left out', { y: 600 }).words[0]
    const read = characters.map((each, i) => (i === 2 ? { ...each, text: 'O' } : each))
    expect(amountOf(lineOf(read))).toEqual({ value: 500, isCertain: false })
  })

  it('compares it with "Payment of … completed"', () => {
    const large = writtenAmount('gpay', '45', 'left out', { y: 600 })
    const again = (text: string) => writtenLine({ text, y: 1390, x: 210, height: 44 })
    // Here the sign became a 2.
    const [payment, of, amount, completed] = again('Payment of 245 completed').words
    const [first, ...others] = amount.characters
    const misread = { ...amount, characters: [{ ...first, confidence: 0.1 }, ...others] }
    const agreeing = { ...again('Payment of 245 completed'), words: [payment, of, misread, completed] }
    expect(amountOf(large, agreeing)).toEqual({ value: 45, isCertain: true })
    expect(amountOf(large, again('Payment of ₹46 completed'))).toEqual({ value: 45, isCertain: false })
    // It is there and can't be read.
    for (const text of ['Payment of zAS completed', 'Payment of completed', 'Payment of']) {
      expect(amountOf(large, again(text))).toEqual({ value: 45, isCertain: false })
    }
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
    const [one, other] = [600, 800].map((y) => writtenAmount('gpay', y === 600 ? '450' : '520', 'left out', { y }))
    expect(amountOf(one, other)?.isCertain).toBe(false)
  })

  it('guesses at one in a sentence', () => {
    expect(amountOf(writtenLine({ text: 'You paid ₹1,250.50 to Asha', y: 600 }))).toEqual({
      value: 1250.5,
      isCertain: false,
    })
  })
})

// The attack. Every way that is known, or that can be thought of, to read an amount wrong, on thousands of amounts as each
// app draws them. The value may then be a wrong guess, but never a certain one.
describe.each<DrawnApp>(['gpay', 'bhim'])('a wrong amount is never certain in %s', (app) => {
  const grouped = (value: number) => value.toLocaleString('en-IN')
  /** All up to 1,300, then one in so many, so that each digit comes in each place. */
  const WHOLE = [
    ...Array.from({ length: 1300 }, (_, i) => i + 1),
    ...Array.from({ length: 450 }, (_, i) => 1301 + i * 197),
    ...Array.from({ length: 150 }, (_, i) => 100_000 + i * 5_989),
    ...[11_375, 71_111, 111_111, 100_000, 777_777],
  ].map(grouped)
  const AMOUNTS = app === 'bhim' ? WHOLE.map((amount, i) => `${amount}.${['00', '50', '11', '75'][i % 4]}`) : WHOLE
  const WITH_PAISE = Array.from({ length: 899 }, (_, i) => ((i + 101) / 100).toFixed(2))

  /** What the reader may be off by, in pixels of the width and of the height. */
  const OFF = [
    [0, 0],
    [3, -2],
    [-3, 2],
  ]

  /** The wrong ones that are certain, as "₹117 as 17". */
  function wrongAndCertain(amounts: string[], readings: (amount: string) => ImageCharacter[][], off = OFF): string[] {
    return amounts.flatMap((amount) =>
      readings(amount)
        .filter((characters) => characters.length > 0)
        .flatMap((characters) =>
          off.flatMap(([wider, higher]) => {
            const line = lineOf(
              characters.map((each) => ({ ...each, box: { ...each.box, height: each.box.height + higher } }))
            )
            const box = { ...line.box, width: line.box.width + wider }
            const found = findAmount({ width: 1080, height: 2500, lines: [...LABELS, { ...line, box }] }, app)
            return found?.isCertain && found.value !== numberOf(amount) ? [`₹${amount} as ${line.text}`] : []
          })
        )
    )
  }

  const written = (amount: string, sign: SignAs) => writtenAmount(app, amount, sign, { y: 600 }).words[0].characters

  /** Without the character at this place: its box is gone too, or goes to the one before or after it. */
  function without(characters: ImageCharacter[], at: number): ImageCharacter[][] {
    const rest = characters.filter((_, i) => i !== at)
    const joined = [at - 1, at]
      .filter((beside) => rest[beside])
      .map((beside) => {
        const box =
          beside < at ? across(rest[beside].box, characters[at].box) : across(characters[at].box, rest[beside].box)
        return rest.with(beside, { ...rest[beside], box })
      })
    return [rest, ...joined]
  }

  it('with any one of its characters left out', () => {
    const readings = (amount: string) =>
      (['left out', 'gone'] as const).flatMap((sign) => {
        const characters = written(amount, sign)
        return characters.flatMap((_, at) => without(characters, at))
      })
    expect(wrongAndCertain(AMOUNTS, readings)).toEqual([])
  })

  it('with a digit and the comma of the thousands left out', () => {
    const readings = (amount: string) => {
      const characters = written(amount, 'left out')
      const once = characters.flatMap((_, at) => without(characters, at))
      return once.map((each) => each.filter((character, i) => i === 0 || character.text !== ','))
    }
    // The reader's boxes were off by no more than this in the real amounts.
    const off = [
      [0, 0],
      [3, -1],
      [-3, 1],
    ]
    expect(wrongAndCertain(AMOUNTS, readings, off)).toEqual([])
  })

  it('with its sign read as any digit, however sure, and however wide the boxes in it', () => {
    const readings = (amount: string) =>
      [...'0123456789'].flatMap((character, i) => {
        const [first, ...others] = written(amount, { character, confidence: [undefined, 0.2, 0.55, 0.99][i % 4] })
        if (others.length === 0) return []
        // Into the next one, up to what would be a sign and a digit.
        const wide = { ...first, box: { ...first.box, width: first.box.width + 60 } }
        const narrow = others.map((each) => ({ ...each, box: { ...each.box, width: Math.min(each.box.width, 50) } }))
        const last = others[others.length - 1]
        const end = {
          ...narrow[narrow.length - 1],
          box: { ...last.box, x: last.box.x + 20, width: last.box.width - 20 },
        }
        return [
          [first, ...others],
          [wide, ...others],
          [wide, ...narrow.slice(0, -1), end],
        ]
      })
    expect(wrongAndCertain(AMOUNTS, readings)).toEqual([])
  })

  it('with a digit read twice', () => {
    const readings = (amount: string) => {
      const characters = written(amount, 'left out')
      return characters.map((character, at) => {
        const half = { ...character.box, width: Math.ceil(character.box.width / 2) }
        const second = { ...half, x: half.x + Math.floor(character.box.width / 2) }
        return [
          ...characters.slice(0, at),
          { ...character, box: half },
          { ...character, box: second },
          ...characters.slice(at + 1),
        ]
      })
    }
    expect(wrongAndCertain(AMOUNTS, readings)).toEqual([])
  })

  it('with the point of its paise left out', () => {
    const readings = (amount: string) => {
      const characters = written(amount, 'left out')
      return without(
        characters,
        characters.findIndex(({ text }) => text === '.')
      )
    }
    expect(wrongAndCertain([...WITH_PAISE, ...AMOUNTS.filter((amount) => amount.includes('.'))], readings)).toEqual([])
  })

  it('and most right ones are, or this would prove nothing', () => {
    const right = AMOUNTS.filter((amount) => amountAs(amount, 'left out', 0.9, app)?.isCertain)
    expect(right.length / AMOUNTS.length).toBeGreaterThan(0.9)
  })
})
