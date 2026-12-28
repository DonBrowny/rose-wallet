import { writtenAmount, writtenReading, type SignAs, type WrittenLine } from '@/test-utils/written-reading'
import type { ImageBox, ReadImage } from '@/types/read-image'
import { extractReferenceNumber } from '@/utils/transaction-identity/extract-reference-number'
import { normalizeReferenceNumber } from '@/utils/transaction-identity/normalize-reference-number'
import * as fs from 'fs'
import * as path from 'path'
import { readPayment } from './read-payment'

const NOW = new Date(2026, 11, 28, 12)
const READINGS = path.join(__dirname, '../../../tools/read-image/readings')

const readingOf = (name: string): ReadImage => JSON.parse(fs.readFileSync(path.join(READINGS, `${name}.json`), 'utf8'))

function holds(outer: ImageBox, inner: ImageBox): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

// `masked/`: what the reader gave for four real receipts, with made-up values in them (pnpm mask-reading). The others:
// what it gave for the made-up receipts of .maestro/files/screenshots.
const SAMPLES = [
  {
    name: 'masked/gpay-person',
    asRead: '6,350',
    app: 'google-pay',
    amount: 6350,
    merchant: 'Chandrasekara Prakash',
    date: new Date(2025, 8, 18, 18, 52),
    reference: '528907241963',
    bank: 'IDBI Bank',
    isSure: true,
  },
  {
    name: 'masked/gpay-business',
    asRead: '35',
    app: 'google-pay',
    amount: 35,
    merchant: 'COASTAL RADIO CLUB PRIVATE',
    date: new Date(2025, 9, 15, 16, 38),
    reference: '528916350847',
    bank: 'IDBI Bank',
    isSure: true,
  },
  {
    name: 'masked/bhim-person',
    asRead: '7483.00',
    app: 'bhim',
    amount: 483,
    merchant: 'Murugesan',
    date: new Date(2025, 9, 13, 18, 41),
    reference: '63274195508',
    bank: 'Union Bank Of Assam',
    isSure: false,
  },
  {
    name: 'masked/bhim-shop',
    asRead: '7695.00',
    app: 'bhim',
    amount: 695,
    merchant: 'NEW ORCHID PAPERS FOR SCHOOL',
    date: new Date(2025, 8, 16, 15, 27),
    reference: '52396018274',
    bank: 'Union Bank Of Assam',
    isSure: false,
  },
  {
    name: 'rose-test-gpay-person',
    asRead: '1,375',
    app: 'google-pay',
    amount: 1375,
    merchant: 'Meenakshi Sundaram',
    date: new Date(2026, 10, 17, 11, 52),
    reference: '609218852764',
    bank: 'Axis Bank',
    isSure: true,
  },
  {
    name: 'rose-test-gpay-business',
    asRead: '45',
    app: 'google-pay',
    amount: 45,
    merchant: 'SUNRISE PAPER BOOK HOUSE',
    date: new Date(2026, 10, 18, 16, 27),
    reference: '609226619285',
    bank: 'Axis Bank',
    isSure: true,
  },
  {
    name: 'rose-test-bhim-person',
    asRead: '7315.00',
    app: 'bhim',
    amount: 315,
    merchant: 'Raghunathan',
    date: new Date(2026, 10, 17, 18, 35),
    reference: '63517240988',
    bank: 'Bank Of Baroda',
    isSure: false,
  },
  {
    name: 'rose-test-bhim-shop',
    asRead: '1,248.50',
    app: 'bhim',
    amount: 1248.5,
    merchant: 'MURUGAN HARDWARE ELECTRICALS STORE',
    date: new Date(2026, 10, 18, 17, 26),
    reference: '52630918427',
    bank: 'Bank Of Baroda',
    isSure: true,
  },
]

describe.each(SAMPLES)('the reading $name', ({ name, asRead, isSure, ...expected }) => {
  const image = readingOf(name)
  const payment = readPayment(image, NOW)!

  it('has its amount, merchant, date, status and reference', () => {
    expect(image.lines.map((line) => line.text)).toContain(asRead)
    expect(payment).toMatchObject({ ...expected, status: 'completed', direction: 'paid', account: '4321' })
  })

  it(isSure ? 'is sure' : 'is not sure, for the sign was read as a digit', () => {
    expect(payment.doubts).toEqual(isSure ? [] : ['amount'])
    expect(payment.isSure).toBe(isSure)
  })

  it('marks the merchant and the amount, and holds both in the crop', () => {
    const whole = { x: 0, y: 0, width: image.width, height: image.height }
    const { marks, crop } = payment
    expect(marks.status).toBeUndefined()
    expect(holds(whole, crop)).toBe(true)
    const amount = image.lines.find((line) => line.text === asRead)!
    expect(holds(marks.amount!, amount.box)).toBe(true)
    const words = image.lines.flatMap((line) => line.words)
    const last = words.find((word) => word.text === expected.merchant.split(' ').at(-1))!
    expect(holds(marks.merchant!, last.box)).toBe(true)
    for (const mark of [marks.merchant!, marks.amount!]) {
      expect(holds(crop, mark)).toBe(true)
      // Room above and below, and whole pixels.
      expect(mark.y - crop.y).toBeGreaterThan(20)
      expect(Object.values(mark).every(Number.isInteger)).toBe(true)
    }
    // Not the "To" before the name.
    const to = image.lines.find((line) => line.text.startsWith('To '))?.words[0]
    if (to && expected.app === 'google-pay') expect(marks.merchant!.x).toBeGreaterThanOrEqual(to.box.x + to.box.width)
  })

  it('gives the same values for TalkBack', () => {
    const { amount, merchant, date } = expected
    expect(payment.reading).toEqual({ amount, merchant, date, status: null })
  })

  it('has the reference that an SMS and a statement row of the payment have', () => {
    const digits = expected.reference.padStart(12, '0')
    expect(payment.reference).toBe(extractReferenceNumber(`Rs.45 debited. UPI Ref No ${digits}.`))
    expect(payment.reference).toBe(normalizeReferenceNumber(`0000${digits}`))
  })
})

// Written by hand from the labels of the two apps: no real sample shows these.

interface Written {
  amount?: string
  sign?: SignAs
  /** Lines in place of the ones with these texts; null takes one away. */
  change?: Record<string, Partial<WrittenLine> | null>
  more?: WrittenLine[]
}

const GOOGLE_PAY: WrittenLine[] = [
  { text: 'To Asha Traders', y: 432, height: 42 },
  { text: 'Pay again', y: 854 },
  { text: 'Completed', y: 1010 },
  { text: '14 Nov 2026, 4:05 pm', y: 1128 },
  { text: 'Axis Bank 4321', y: 1317, x: 276 },
  { text: 'UPI reference number', y: 1475, x: 106 },
  { text: '609218852764', y: 1540, x: 106 },
  { text: 'To: ASHA TRADERS', y: 1635, x: 106 },
  { text: 'From: RAVI VERMA (Axis Bank)', y: 1789, x: 106 },
  { text: 'Google transaction ID', y: 1949, x: 106 },
  { text: 'MADEupQrVxZb', y: 2013, x: 106 },
  { text: 'POWERED BY', y: 2153, height: 18 },
  { text: 'Google Pay', y: 2436, height: 45 },
]

const BHIM: WrittenLine[] = [
  { text: "BHIM - Bharat's Own Payments App", y: 187, height: 39 },
  { text: 'Paid', y: 461, height: 32 },
  { text: 'Banking Name', y: 804, x: 119, height: 28 },
  { text: 'Asha Traders', y: 861, x: 119 },
  { text: 'Transaction ID', y: 967, x: 116, height: 26 },
  { text: 'Date & Time', y: 969, x: 578, height: 26 },
  { text: '063517240988', y: 1030, x: 118, height: 26 },
  { text: '9th Nov 26, 06:40 pm', y: 1030, x: 576, height: 30 },
  { text: 'To UPI ID', y: 1184, x: 117, height: 26 },
  { text: 'Remarks', y: 1184, x: 577, height: 26 },
  { text: 'asha@okaxis', y: 1240, x: 117 },
  { text: 'NO REMARK', y: 1242, x: 594 },
  { text: 'Debited account', y: 1401, x: 118, height: 27 },
  { text: 'Bank Of Baroda', y: 1459, x: 201 },
  { text: 'XXXX4321', y: 1506, x: 202, height: 27 },
  { text: 'Process details', y: 1613, x: 117, height: 28 },
  { text: 'Payment initiated by Ravi Verma', y: 1711, x: 242 },
  { text: 'Payment received by Asha Traders', y: 2021, x: 242 },
]

function written(app: WrittenLine[], { amount, sign = 'left out', change = {}, more = [] }: Written = {}): ReadImage {
  const lines = app.flatMap((line) => {
    const other = change[line.text]
    return other === null ? [] : [{ ...line, ...other }]
  })
  const large = amount
    ? [writtenAmount(amount, sign, { y: app === BHIM ? 557 : 602, height: app === BHIM ? 92 : 111 })]
    : []
  return writtenReading([...lines, ...more, ...large], 3000)
}

const read = (app: WrittenLine[], how: Written = {}, now = NOW) =>
  readPayment(written(app, { amount: app === BHIM ? '1,250.00' : '1,250', ...how }), now)!

describe('what no real sample shows, written by hand', () => {
  it('is sure of the plain one that the others change', () => {
    expect(read(GOOGLE_PAY)).toMatchObject({ amount: 1250, merchant: 'Asha Traders', doubts: [] })
    expect(read(BHIM)).toMatchObject({ amount: 1250, merchant: 'Asha Traders', doubts: [] })
  })

  it.each([
    ['Failed', 'failed', 'Failed'],
    ['Payment failed', 'failed', 'Failed'],
    ['Pending', 'pending', 'Pending'],
    ['Processing', 'pending', 'Pending'],
  ])('a payment that says "%s"', (text, status, spoken) => {
    for (const [app, line] of [
      [GOOGLE_PAY, 'Completed'],
      [BHIM, 'Paid'],
    ] as const) {
      const image = written(app, { amount: app === BHIM ? '450.00' : '450', change: { [line]: { text } } })
      const payment = readPayment(image, NOW)!
      expect(payment).toMatchObject({ status, amount: 450, isSure: false, reading: { status: spoken } })
      expect(payment.doubts).toContain('status')
      // The words that say so are marked, and in the crop.
      const words = image.lines.find((each) => each.text === text)!
      expect(holds(payment.marks.status!, words.box)).toBe(true)
      expect(holds(payment.crop, payment.marks.status!)).toBe(true)
    }
  })

  it('says pending for TalkBack without the number in the sentence', () => {
    const more = [{ text: 'Payment of 2450 pending', y: 1390, x: 210 }]
    const payment = read(GOOGLE_PAY, { amount: '450', change: { Completed: null }, more })
    expect(payment).toMatchObject({ status: 'pending', reading: { status: 'Pending' }, isSure: false })
  })

  it('is not sure of a completed payment that also says it is pending', () => {
    const payment = read(GOOGLE_PAY, { more: [{ text: 'Payment pending', y: 1390, x: 210 }] })
    expect(payment).toMatchObject({ status: 'pending', isSure: false })
  })

  it('money received in Google Pay: "From" in the heading', () => {
    const payment = read(GOOGLE_PAY, {
      change: { 'To Asha Traders': { text: 'From Anjali Rao' }, 'Pay again': null },
    })
    expect(payment).toMatchObject({ direction: 'received', merchant: 'Anjali Rao', status: 'completed', isSure: false })
    expect(payment.reading.status).toBe('Received')
    expect(payment.marks.status).toBeDefined()
  })

  it('money received in BHIM: "Received" in place of "Paid"', () => {
    const payment = read(BHIM, {
      change: { Paid: { text: 'Received' }, 'Debited account': { text: 'Credited account' } },
    })
    expect(payment).toMatchObject({ direction: 'received', status: 'completed', bank: 'Bank Of Baroda', isSure: false })
    expect(payment.doubts).toContain('direction')
  })

  it('"Payment received by", the last step of a payment in BHIM, is no money received', () => {
    expect(read(BHIM)).toMatchObject({ direction: 'paid', isSure: true })
  })

  it('a remark that says "Pending" or names a day is the user’s', () => {
    for (const text of ['Pending', 'Rent of 1 Dec 2026', 'Received']) {
      expect(read(BHIM, { change: { 'NO REMARK': { text } } })).toMatchObject({
        status: 'completed',
        direction: 'paid',
        date: new Date(2026, 10, 9, 18, 40),
        isSure: true,
      })
    }
  })

  it('paise in Google Pay are read and never sure', () => {
    expect(read(GOOGLE_PAY, { amount: '1,250.50' })).toMatchObject({ amount: 1250.5, doubts: ['amount'] })
  })

  it('an amount without paise in BHIM is not sure: the point may be what was not read', () => {
    expect(read(BHIM, { amount: '315' })).toMatchObject({ amount: 315, doubts: ['amount'] })
  })

  it('a picture taken with the phone’s own buttons is read and never sure', () => {
    const more = [
      { text: '9:41', y: 40, x: 60 },
      { text: '85', y: 40, x: 960 },
    ]
    expect(read(GOOGLE_PAY, { more })).toMatchObject({
      amount: 1250,
      date: new Date(2026, 10, 14, 16, 5),
      doubts: ['layout'],
    })
    // Without the foot of the page.
    expect(read(GOOGLE_PAY, { change: { 'Google Pay': null } }).doubts).toEqual(['layout'])
  })

  it('without the amount it gives the rest', () => {
    const payment = readPayment(written(GOOGLE_PAY), NOW)!
    expect(payment).toMatchObject({ amount: null, merchant: 'Asha Traders', doubts: ['amount'] })
    expect(payment.marks.amount).toBeUndefined()
    expect(holds(payment.crop, payment.marks.merchant!)).toBe(true)
  })

  it('without the merchant or the date it gives the rest', () => {
    const nameless = { 'To Asha Traders': null, 'To: ASHA TRADERS': null }
    expect(read(GOOGLE_PAY, { change: nameless })).toMatchObject({ merchant: null, amount: 1250, isSure: false })
    expect(read(GOOGLE_PAY, { change: { '14 Nov 2026, 4:05 pm': null } })).toMatchObject({
      date: null,
      doubts: ['date'],
    })
  })

  it('takes the name at the bank when the heading was not read, and is not sure', () => {
    expect(read(GOOGLE_PAY, { change: { 'To Asha Traders': null } })).toMatchObject({
      merchant: 'ASHA TRADERS',
      isSure: false,
    })
  })

  it('reads a name of two lines whole, and is not sure', () => {
    const more = [{ text: 'and General Stores', y: 484, height: 42 }]
    const payment = read(GOOGLE_PAY, { more })
    expect(payment).toMatchObject({ merchant: 'Asha Traders and General Stores', doubts: ['merchant'] })
    expect(payment.marks.merchant!.height).toBeGreaterThan(90)
  })

  it('keeps the phone number under the name out of it', () => {
    const more = [{ text: '+91 ooooo o1234', y: 491, height: 34 }]
    expect(read(GOOGLE_PAY, { more })).toMatchObject({ merchant: 'Asha Traders', amount: 1250, doubts: [] })
  })

  it('is not sure of a date in the future', () => {
    const now = new Date(2026, 10, 14, 16, 4)
    expect(read(GOOGLE_PAY, {}, now)).toMatchObject({ date: new Date(2026, 10, 14, 16, 5), doubts: ['date'] })
    expect(read(GOOGLE_PAY, {}, new Date(2026, 10, 14, 16, 5)).isSure).toBe(true)
  })

  it('takes a date without a year as the nearest in the past', () => {
    const change = (text: string) => ({ change: { '14 Nov 2026, 4:05 pm': { text } } })
    const january = new Date(2027, 0, 3, 10)
    expect(read(GOOGLE_PAY, change('31 Dec, 4:05 pm'), january).date).toEqual(new Date(2026, 11, 31, 16, 5))
    expect(read(GOOGLE_PAY, change('2 Jan, 4:05 pm'), january).date).toEqual(new Date(2027, 0, 2, 16, 5))
  })
})

describe('another app', () => {
  const OTHER: WrittenLine[] = [
    { text: 'Transaction Successful', y: 100, x: 200 },
    { text: '04:05 pm on 14 Nov 2026', y: 160, x: 200 },
    { text: 'Paid to', y: 300, x: 80 },
    { text: 'Asha Traders', y: 360, x: 200 },
    { text: '₹1,250', y: 360, x: 860 },
    { text: 'Debited from', y: 700, x: 80 },
    { text: 'UTR: 609218852764', y: 800, x: 200 },
  ]

  it('is read by its labels, and never sure', () => {
    const payment = readPayment(writtenReading(OTHER), NOW)!
    expect(payment).toMatchObject({
      app: 'unknown',
      amount: 1250,
      merchant: 'Asha Traders',
      date: new Date(2026, 10, 14, 16, 5),
      status: 'completed',
      direction: 'paid',
      reference: '609218852764',
      isSure: false,
    })
    expect(payment.doubts).toContain('app')
  })

  it('is no Google Pay for naming it', () => {
    const more = [{ text: 'PhonePe', y: 2300 }]
    expect(read(GOOGLE_PAY, { more })).toMatchObject({ app: 'unknown', isSure: false })
    const paidThere = { text: 'asha@okaxis on Google Pay', y: 900, x: 80 }
    expect(readPayment(writtenReading([...OTHER, paidThere]), NOW)?.app).toBe('unknown')
  })
})

describe('no payment', () => {
  it.each<[string, WrittenLine[]]>([
    ['nothing', []],
    [
      'a chat',
      [
        { text: '9:41', y: 30, x: 40 },
        { text: 'Asha', y: 120, x: 200 },
        { text: 'Did you pay the 500 for dinner?', y: 400, x: 60 },
        { text: 'Yes, paid ₹500 yesterday', y: 520, x: 400 },
        { text: 'Done', y: 640, x: 60 },
        { text: '4:05 pm', y: 700, x: 60 },
      ],
    ],
    [
      'a photo of a shop',
      [
        { text: 'ASHA TRADERS', y: 300, height: 120 },
        { text: '24', y: 700, height: 200 },
        { text: 'Open 9:00 to 21:00', y: 1200 },
      ],
    ],
    [
      'a list to do',
      [
        { text: 'To buy for Sunday', y: 100, x: 40 },
        { text: 'Completed', y: 300, x: 40 },
        { text: 'Milk', y: 400, x: 40 },
      ],
    ],
  ])('in %s', (_, lines) => {
    expect(readPayment(writtenReading(lines), NOW)).toBeNull()
  })
})

it('changes nothing in what it is given', () => {
  const freeze = <T>(value: T): T => {
    if (value && typeof value === 'object') Object.values(Object.freeze(value)).forEach(freeze)
    return value
  }
  const image = freeze(readingOf('masked/bhim-shop'))
  expect(readPayment(image, NOW)).toEqual(readPayment(image, NOW))
})
