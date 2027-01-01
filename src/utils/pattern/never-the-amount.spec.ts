import {
  canBeSpendAmount,
  findForeignAmounts,
  isBalanceOrLimitAt,
  leadsToBalanceOrLimit,
  startsBalanceOrLimit,
} from './never-the-amount'

/** The span of `figure` in `body`, by its first place. */
function spanOf(body: string, figure: string) {
  const start = body.indexOf(figure)
  if (start === -1) throw new Error(`"${figure}" is not in "${body}"`)
  return { start, end: start + figure.length }
}

describe('leadsToBalanceOrLimit', () => {
  it.each([
    'Avl Lmt: ',
    'Avl Lmt:INR ',
    'Avbl Limit: INR ',
    'Avbl Limit: ',
    'Available limit: INR ',
    'Available limit is INR. ',
    'Available credit limit is Rs ',
    'Available Credit limit is ',
    'Limit Rs ',
    '.Limit ',
    'your passbook balance against GJAHD00000000000000 is Rs. ',
    'Avl Bal ',
    'Avl bal:INR ',
    'Avl Bal in A/c XX1234 is Rs.',
    'Avl Bal as on 12-05-26: ',
    'New Bal :INR ',
    'New bal: INR.',
    'Your new balance is Rs.',
    'Bal INR ',
    'Current outstanding is Rs ',
    'outstanding: ₹',
    'ledger balance ₹',
  ])('"%s" leads to a balance or a limit', (words) => {
    expect(leadsToBalanceOrLimit(`Spent Rs 100 at SHOP. ${words}`)).toBe(true)
  })

  it.each([
    'Spent ',
    'INR 1,604.00 spent. If not you, call ',
    'Avl Lmt: INR 50,000. Spent ',
    'Your Txn limit has been updated to ',
    'Payment of Rs 500 against the outstanding. Paid ',
    'debited by ',
    'at NEW BALANCE for ',
    'Avl Bal Rs 1,000 after a debit of Rs ',
    'SamplePay Private Limited ',
  ])('"%s" does not', (words) => {
    expect(leadsToBalanceOrLimit(words)).toBe(false)
  })
})

describe('isBalanceOrLimitAt', () => {
  it('looks only at the words before the figure: a limit after it does not count', () => {
    const body = 'INR 1,604.00 spent using ICICI Bank Card XX0000 on ONYX BAR. Avl Limit: INR 99,99,999.99.'
    expect(isBalanceOrLimitAt(body, body.indexOf('INR 1,604.00'))).toBe(false)
    expect(isBalanceOrLimitAt(body, body.indexOf('INR 99,99,999.99'))).toBe(true)
  })

  it('takes a figure with or without its currency', () => {
    const body = 'Avbl Limit: INR 99999.9'
    expect(isBalanceOrLimitAt(body, body.indexOf('INR'))).toBe(true)
    expect(isBalanceOrLimitAt(body, body.indexOf('99999.9'))).toBe(true)
  })
})

describe('findForeignAmounts', () => {
  it.each([
    ['SGD 100.00 spent', 'SGD 100.00'],
    ['used at SHOP for EUR 100.00 on', 'EUR 100.00'],
    ['paid 42.50 USD at', '42.50 USD'],
    ['spent $5.90 at', '$5.90'],
    ['THB 1500.50 spent', 'THB 1500.50'],
  ])('finds the foreign figure of "%s"', (body, figure) => {
    expect(findForeignAmounts(body)).toEqual([spanOf(body, figure)])
  })

  it('finds none in a rupee spend, also with a reference that has letters', () => {
    expect(findForeignAmounts('INR 1,604.00 spent on 01-May-26 Ref ABCD1234 UPI 543210987654')).toEqual([])
  })
})

describe('canBeSpendAmount', () => {
  it('refuses a balance or a limit', () => {
    const body = 'Spent INR 500 at SHOP. Avl Lmt: INR 50,000'
    expect(canBeSpendAmount(body, spanOf(body, 'INR 500'))).toBe(true)
    expect(canBeSpendAmount(body, spanOf(body, 'INR 50,000'))).toBe(false)
  })

  it('in a foreign spend, refuses every rupee figure but the rupees given for it', () => {
    const due = 'used at SHOP for EUR 100.00 on 01/09/26. Avl limit INR 99999.99; due INR 50.00.'
    expect(canBeSpendAmount(due, spanOf(due, 'INR 99999.99'))).toBe(false)
    expect(canBeSpendAmount(due, spanOf(due, 'INR 50.00'))).toBe(false)

    const bracket = 'USD 10.00 (INR 850.00) spent at SHOP'
    expect(canBeSpendAmount(bracket, spanOf(bracket, 'INR 850.00'))).toBe(true)

    const before = 'INR 850.00 (USD 10.00) spent at SHOP'
    expect(canBeSpendAmount(before, spanOf(before, 'INR 850.00'))).toBe(true)

    const bar = 'USD 12.00 | Rs. 1,000.00 spent on your credit card'
    expect(canBeSpendAmount(bar, spanOf(bar, 'Rs. 1,000.00'))).toBe(true)

    const notPlain = 'USD 10.00 spent at SHOP, about INR 850.00'
    expect(canBeSpendAmount(notPlain, spanOf(notPlain, 'INR 850.00'))).toBe(false)
  })
})

describe('canBeSpendAmount with a foreign figure after the rupees', () => {
  it('keeps the rupees: what they bought, or a promotion, is no foreign spend', () => {
    const bought = 'charged INR 1,234.56 for USD 14.99 at NETFLIX'
    expect(canBeSpendAmount(bought, spanOf(bought, 'INR 1,234.56'))).toBe(true)

    const promotion = 'INR 1,250.00 spent at BOOK HAVEN. Get $5 off on your next order'
    expect(canBeSpendAmount(promotion, spanOf(promotion, 'INR 1,250.00'))).toBe(true)
  })

  it('still refuses a rupee figure after the foreign spend', () => {
    const body = 'SGD 100.00 spent at SHOP. Avl Lmt INR 99,999.90; due INR 50.00'
    expect(canBeSpendAmount(body, spanOf(body, 'INR 50.00'))).toBe(false)
  })
})

describe('startsBalanceOrLimit', () => {
  it('starts at the words of a balance or a limit followed by its figure', () => {
    const body = 'to SHOP New bal: Rs 10. Or Avl Lmt INR 5,000'
    expect(startsBalanceOrLimit(body, body.indexOf('New'))).toBe(true)
    expect(startsBalanceOrLimit(body, body.indexOf('Avl'))).toBe(true)
  })

  it('does not start at a shop called NEW BALANCE', () => {
    const body = 'Spent Rs 2,999 at NEW BALANCE on 12-05-26. Avl Lmt: Rs 50,000'
    expect(startsBalanceOrLimit(body, body.indexOf('NEW'))).toBe(false)
    expect(startsBalanceOrLimit(body, body.indexOf('BALANCE'))).toBe(false)
  })
})
