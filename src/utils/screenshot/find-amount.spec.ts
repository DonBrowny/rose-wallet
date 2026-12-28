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
      // Three digits before a point can be four, with one and the comma lost.
      expect(amountAs(`${amount}.50`, 'left out', 0.9, 'bhim')).toEqual({
        value: numberOf(amount) + 0.5,
        isCertain: amount.length !== 3,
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

// Many amounts: more than the 5 s of Jest on a slow machine.
jest.setTimeout(30_000)

// The attack. Every way that is known, or that can be thought of, to read an amount wrong, on many amounts as each app
// draws them. The value may then be a wrong guess, but never a certain one. What is not closed is named at the end.
describe.each<DrawnApp>(['gpay', 'bhim'])('a wrong amount is never certain in %s', (app) => {
  const grouped = (value: number) => value.toLocaleString('en-IN')
  const inPaise = (amount: string, i: number) => `${amount}.${['00', '50', '11', '75'][i % 4]}`
  const range = (length: number, from: number, step: number) => Array.from({ length }, (_, i) => from + i * step)
  /** All up to 300, then one in so many, so that each digit comes in each place. */
  const WHOLE = [
    ...range(300, 1, 1),
    ...range(330, 301, 3),
    ...range(200, 1291, 397),
    ...range(90, 100_000, 9_989),
    ...[11_375, 71_111, 111_111, 711_111, 777_777],
  ].map(grouped)
  const FEW = [
    ...range(60, 3, 17),
    ...range(60, 1001, 71),
    ...range(30, 5_003, 3_137),
    ...range(20, 101_111, 41_011),
  ].map(grouped)
  const asDrawn = (amounts: string[]) => (app === 'bhim' ? amounts.map(inPaise) : amounts)
  const AMOUNTS = asDrawn(WHOLE)
  const SOME = asDrawn(FEW)
  const BELOW_TEN = range(899, 101, 1).map((paise) => (paise / 100).toFixed(2))

  type Read = ImageCharacter[]

  /** What the reader may be off by, in pixels of the width and of the height. */
  const OFF = [
    [0, 0],
    [3, -2],
    [-3, 2],
    [5, -2],
    [-5, 2],
  ]

  /** The wrong ones that are certain, as "₹117 as 17". */
  function wrongAndCertain(amounts: string[], readings: (amount: string) => Read[], off = OFF): string[] {
    const wrong = amounts.flatMap((amount) =>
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
    return [...new Set(wrong)]
  }

  const written = (amount: string, sign: SignAs, how: Partial<AmountPlace> = {}) =>
    writtenAmount(app, amount, sign, { y: 600, ...how }).words[0].characters

  /** Without the character at this place: its box is gone too, or goes to the one before or after it. */
  function without(characters: Read, at: number): Read[] {
    const rest = characters.filter((_, i) => i !== at)
    const joined = [at - 1, at]
      .filter((beside) => rest[beside])
      .map((beside) => {
        const [from, to] = beside < at ? [rest[beside], characters[at]] : [characters[at], rest[beside]]
        return rest.with(beside, { ...rest[beside], box: across(from.box, to.box) })
      })
    return [rest, ...joined]
  }
  const withoutOne = (characters: Read) => characters.flatMap((_, at) => without(characters, at))

  // How much higher a comma makes the box is not measured to the last pixel.
  const COMMAS = app === 'bhim' ? [1.12, 1.14, 1.17] : [1.1, 1.117, 1.14]

  it.each(COMMAS)('with any one of its characters left out, with a comma of %s', (comma) => {
    const readings = (amount: string) =>
      (['left out', 'gone'] as const).flatMap((sign) => withoutOne(written(amount, sign, { comma })))
    expect(wrongAndCertain(AMOUNTS, readings, OFF.slice(0, 3))).toEqual([])
  })

  it.each(COMMAS)('with a digit and the comma of the thousands left out, with a comma of %s', (comma) => {
    const readings = (amount: string) =>
      withoutOne(written(amount, 'left out', { comma })).map((each) =>
        each.filter((character, i) => i === 0 || character.text !== ',')
      )
    expect(wrongAndCertain(AMOUNTS, readings)).toEqual([])
  })

  it.each(COMMAS)('with any two of its characters left out, with a comma of %s', (comma) => {
    const readings = (amount: string) => withoutOne(written(amount, 'left out', { comma })).flatMap(withoutOne)
    expect(wrongAndCertain(SOME, readings, OFF.slice(0, 3))).toEqual([])
  })

  it('with its sign read as any digit, however sure, and however wide the boxes in it', () => {
    const readings = (amount: string) =>
      [...'0123456789'].flatMap((character, i) => {
        const [first, ...others] = written(amount, { character, confidence: [undefined, 0.2, 0.55, 0.99][i % 4] })
        // Into the next one, up to what would be a sign and a digit.
        const wide = { ...first, box: { ...first.box, width: first.box.width + 60 } }
        const narrow = others.map((each) => ({ ...each, box: { ...each.box, width: Math.min(each.box.width, 50) } }))
        const { box } = others[others.length - 1]
        const end = { ...narrow[narrow.length - 1], box: { ...box, x: box.x + 20, width: box.width - 20 } }
        return [
          [first, ...others],
          [wide, ...others],
          [wide, ...narrow.slice(0, -1), end],
        ]
      })
    expect(wrongAndCertain(AMOUNTS, readings, OFF.slice(0, 3))).toEqual([])
  })

  it('with a digit read twice', () => {
    const readings = (amount: string) => {
      const characters = written(amount, 'left out')
      return characters.map((character, at) => {
        const half = Math.floor(character.box.width / 2)
        const first = { ...character, box: { ...character.box, width: half } }
        const second = { ...character, box: { ...character.box, x: character.box.x + half, width: half } }
        return [...characters.slice(0, at), first, second, ...characters.slice(at + 1)]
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
    const withPoint = SOME.filter((amount) => amount.includes('.'))
    expect(wrongAndCertain([...BELOW_TEN, ...withPoint], readings)).toEqual([])
  })

  it('with a comma read as a point, or a point as a comma', () => {
    const swapped: Record<string, string> = { ',': '.', '.': ',' }
    const swap = (each: ImageCharacter) => ({ ...each, text: swapped[each.text] ?? each.text })
    const readings = (amount: string) => {
      const characters = written(amount, 'left out')
      const one = characters.flatMap((each, at) => (swapped[each.text] ? [characters.with(at, swap(each))] : []))
      return [...one, characters.map(swap)]
    }
    expect(wrongAndCertain([...BELOW_TEN, ...AMOUNTS], readings)).toEqual([])
  })

  it.each([1, 2, 3, 4])('with digits up to 0.03 wider or narrower than they were measured, drawing %s', (drawing) => {
    // The same ones in each run, in pixels.
    const wider = (character: string) => (/\d/.test(character) ? ((Number(character) * 5 + drawing * 3) % 7) - 3 : 0)
    const readings = (amount: string) => {
      const characters = written(amount, 'left out', { wider })
      const point = characters.findIndex(({ text }) => text === '.')
      return point < 0 ? withoutOne(characters) : [...withoutOne(characters), ...without(characters, point)]
    }
    expect(wrongAndCertain([...SOME, ...BELOW_TEN], readings, OFF.slice(0, 1))).toEqual([])
  })

  it('and most right ones are, or this would prove nothing', () => {
    // But for three digits before a point, which may lack a comma.
    const known = AMOUNTS.filter((amount) => !/^\d{3}\./.test(amount))
    const right = known.filter((amount) => amountAs(amount, 'left out', 0.9, app)?.isCertain)
    expect(right.length / known.length).toBeGreaterThan(0.9)
  })

  // A width can't show these: only the reader's own confidence stands against them, and in Google Pay the second amount
  // of a receipt that has one. They are here so that what is written about them stays true.
  describe('known limits, not closed', () => {
    const [amount, sum] = app === 'bhim' ? ['26.00', 26] : ['26', 26]

    it('a digit read as another one of about the same width', () => {
      const [first, ...rest] = written(amount, 'left out')
      const as = (text: string, confidence = 0.9) => amountIn(app, [lineOf([{ ...first, text, confidence }, ...rest])])
      expect(as('3')).toEqual({ value: sum + 10, isCertain: true })
      // Not one of another width, and not one that the reader doubts.
      expect(as('1')?.isCertain).toBe(false)
      expect(as('3', 0.4)?.isCertain).toBe(false)
    })

    it('a sign read as a digit with a good confidence, and with the first digit in its box', () => {
      const [first, ...rest] = written(amount, 'left out')
      const as = (confidence: number) => amountIn(app, [lineOf([{ ...first, text: '7', confidence }, ...rest])])
      expect(as(0.8)?.isCertain).toBe(true)
      // The most that a sign had in any reading so far.
      expect(as(0.24)?.isCertain).toBe(false)
    })
  })
})
