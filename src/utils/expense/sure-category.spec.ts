import {
  isSureOfAnyAmount,
  SURE_SAME_AMOUNT,
  SURE_SAME_MERCHANT,
  sureCategory,
  type SureCategoryInput,
} from './sure-category'

const FOOD = 1
const BILLS = 2
const SHOPPING = 3
const OTHER = 9

/** Past expenses as [amount, category]. */
function sure(amount: number, past: [number, number | null][], setting: SureCategoryInput['setting'] = 'automatic') {
  return sureCategory({
    amount,
    setting,
    past: past.map(([paid, categoryId]) => ({ amount: paid, categoryId })),
    otherCategoryId: OTHER,
  })
}

const times = (count: number, amount: number, category: number | null) =>
  Array.from({ length: count }, (): [number, number | null] => [amount, category])

describe('what the user set for the merchant', () => {
  it('asks each time on "Always ask", whatever was learned', () => {
    expect(sure(250, times(5, 250, FOOD), 'always-ask')).toBeNull()
  })

  it('takes the chosen category, whatever was learned, and with nothing learned', () => {
    expect(sure(250, times(5, 250, FOOD), { categoryId: BILLS })).toBe(BILLS)
    expect(sure(250, [], { categoryId: BILLS })).toBe(BILLS)
  })
})

describe('past expenses of the same amount', () => {
  // A payment wallet: the internet bill is ₹799 each month, and the rest is shopping.
  const wallet: [number, number | null][] = [...times(2, 799, BILLS), [1250, SHOPPING], [340, SHOPPING], [89, FOOD]]

  it('decide for a merchant used for many things, and any other amount is asked about', () => {
    expect(sure(799, wallet)).toBe(BILLS)
    expect(sure(800, wallet)).toBeNull()
    expect(sure(1250, wallet)).toBeNull()
  })

  it(`have to be ${SURE_SAME_AMOUNT}`, () => {
    expect(sure(799, times(SURE_SAME_AMOUNT - 1, 799, BILLS))).toBeNull()
    expect(sure(799, times(SURE_SAME_AMOUNT, 799, BILLS))).toBe(BILLS)
  })

  it('are compared to the paisa', () => {
    expect(sure(0.3, [[0.1 + 0.2, BILLS], [0.3, BILLS]])).toBe(BILLS) // prettier-ignore
    expect(sure(799.5, times(2, 799, BILLS))).toBeNull()
  })

  it('are mixed by one in another category, under Other, or with none', () => {
    for (const other of [SHOPPING, OTHER, null]) {
      expect(sure(799, [...times(3, 799, BILLS), [799, other]])).toBeNull()
    }
  })

  it('ask again when the price of a bill changes, at a merchant used for more', () => {
    expect(sure(849, wallet)).toBeNull()
    expect(sure(849, [...wallet, [849, BILLS]])).toBeNull()
    expect(sure(849, [...wallet, ...times(2, 849, BILLS)])).toBe(BILLS)
  })
})

describe('all past expenses of the merchant', () => {
  it(`have to be ${SURE_SAME_MERCHANT}, whatever they cost`, () => {
    const past: [number, number][] = [
      [120, FOOD],
      [310, FOOD],
      [95, FOOD],
    ]
    expect(sure(250, past.slice(0, SURE_SAME_MERCHANT - 1))).toBeNull()
    expect(sure(250, past)).toBe(FOOD)
  })

  it('keep a merchant sure when the price of its one bill changes', () => {
    expect(sure(849, times(3, 799, BILLS))).toBe(BILLS)
  })

  it('are mixed by one in another category, under Other, or with none', () => {
    for (const other of [SHOPPING, OTHER, null]) {
      expect(sure(250, [...times(4, 120, FOOD), [95, other]])).toBeNull()
    }
  })
})

it('is never sure of Other', () => {
  expect(sure(250, times(5, 250, OTHER))).toBeNull()
  expect(sure(251, times(5, 250, OTHER))).toBeNull()
})

it('is never sure of no category', () => {
  expect(sure(250, times(5, 250, null))).toBeNull()
  expect(sureCategory({ amount: 1, setting: 'automatic', past: [], otherCategoryId: null })).toBeNull()
})

describe('isSureOfAnyAmount', () => {
  const any = (past: [number, number | null][], setting: SureCategoryInput['setting'] = 'automatic') =>
    isSureOfAnyAmount({
      setting,
      past: past.map(([amount, categoryId]) => ({ amount, categoryId })),
      otherCategoryId: OTHER,
    })

  it('is what the user set, or a merchant always in one category that is not Other', () => {
    expect(any([], { categoryId: BILLS })).toBe(true)
    expect(any(times(5, 250, FOOD), 'always-ask')).toBe(false)
    expect(any(times(3, 250, FOOD))).toBe(true)
    expect(any(times(3, 250, OTHER))).toBe(false)
  })

  it('is false when Rose is sure of one amount only', () => {
    expect(any(times(2, 799, BILLS))).toBe(false)
    expect(any([...times(2, 799, BILLS), [1250, SHOPPING]])).toBe(false)
  })
})
