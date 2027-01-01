import {
  anyAmountCategory,
  isSureOfAnyAmount,
  RECENT_DAYS,
  recentSince,
  SURE_SAME_AMOUNT,
  SURE_SAME_MERCHANT,
  sureCategory,
  type PastExpense,
  type SureCategoryInput,
} from './sure-category'

const FOOD = 1
const BILLS = 2
const SHOPPING = 3
const UTILITIES = 4
const OTHER = 9

const NOW = new Date(2027, 0, 1, 12)

/** Noon of the day `days` days before NOW. */
function daysAgo(days: number): Date {
  return new Date(2027, 0, 1 - days, 12)
}

/** Past expenses as [amount, category], the newest first, on one day each from yesterday back: all recent. */
function pastOf(past: [number, number | null][]): PastExpense[] {
  return past.map(([amount, categoryId], index) => ({
    id: past.length - index,
    amount,
    categoryId,
    occurredAt: daysAgo(index + 1),
  }))
}

function sure(amount: number, past: [number, number | null][], setting: SureCategoryInput['setting'] = 'automatic') {
  return sureCategory({ amount, setting, past: pastOf(past), otherCategoryId: OTHER, now: NOW })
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

  // Changed by #284: with four of the last five under Food, the newest among them, Rose is sure of Food.
  it('are mixed by one in another category, under Other, or with none: the recent ones decide', () => {
    for (const other of [SHOPPING, OTHER, null]) {
      expect(sure(250, [...times(4, 120, FOOD), [95, other]])).toBe(FOOD)
      expect(sure(250, [[95, other], ...times(4, 120, FOOD)])).toBeNull()
    }
  })
})

it('is never sure of Other', () => {
  expect(sure(250, times(5, 250, OTHER))).toBeNull()
  expect(sure(251, times(5, 250, OTHER))).toBeNull()
})

it('is never sure of no category', () => {
  expect(sure(250, times(5, 250, null))).toBeNull()
  expect(sureCategory({ amount: 1, setting: 'automatic', past: [], otherCategoryId: null, now: NOW })).toBeNull()
})

describe('isSureOfAnyAmount', () => {
  const any = (past: [number, number | null][], setting: SureCategoryInput['setting'] = 'automatic') =>
    isSureOfAnyAmount({ setting, past: pastOf(past), otherCategoryId: OTHER, now: NOW })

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

describe('the recent expenses of the merchant (#284)', () => {
  const F = (amount = 100): [number, number] => [amount, FOOD]
  const S = (amount = 200): [number, number] => [amount, SHOPPING]
  const U = (amount = 799): [number, number] => [amount, UTILITIES]
  const O = (amount = 300): [number, number] => [amount, OTHER]
  /** An amount no past expense had. */
  const NEW = 512.5

  /** Expenses with their own dates, as [amount, category, days ago]; ids in the order given, the first the highest. */
  function dated(past: [number, number | null, number][]): PastExpense[] {
    return past.map(([amount, categoryId, days], index) => ({
      id: past.length - index,
      amount,
      categoryId,
      occurredAt: daysAgo(days),
    }))
  }
  const sureOf = (amount: number, past: PastExpense[], setting: SureCategoryInput['setting'] = 'automatic') =>
    sureCategory({ amount, setting, past, otherCategoryId: OTHER, now: NOW })

  describe('the examples of the ticket', () => {
    it('F F F F F, and one S two years ago: Food', () => {
      const past = [...pastOf([F(), F(120), F(90), F(160), F(80)]), ...dated([[200, SHOPPING, 730]])]
      expect(sureOf(NEW, past)).toBe(FOOD)
    })

    it('F F S F S: Food', () => {
      expect(sure(NEW, [F(), F(), S(), F(), S()])).toBe(FOOD)
    })

    it('S F F F F: asks, the newest is elsewhere', () => {
      expect(sure(NEW, [S(), F(), F(), F(), F()])).toBeNull()
    })

    it('F S F S U: asks, no three', () => {
      expect(sure(NEW, [F(), S(), F(), S(), U()])).toBeNull()
    })

    it('F F F, all over a year ago: Food, by the rule of today', () => {
      expect(sureOf(NEW, dated([[100, FOOD, 400], [120, FOOD, 500], [90, FOOD, 600]]))).toBe(FOOD) // prettier-ignore
    })

    it('S last month, F F F over a year ago: asks, one recent expense', () => {
      const past = dated([[200, SHOPPING, 30], [100, FOOD, 400], [120, FOOD, 500], [90, FOOD, 600]]) // prettier-ignore
      expect(sureOf(NEW, past)).toBeNull()
    })

    it('U ₹799, S, U ₹799, S, S, and ₹799: Utilities, by the rule of today', () => {
      expect(sure(799, [U(), S(), U(), S(), S()])).toBe(UTILITIES)
    })

    it('S, U ₹799, S, S, S, and ₹512: Shopping', () => {
      expect(sure(512, [S(), U(), S(), S(), S()])).toBe(SHOPPING)
    })

    it('S, U ₹799, S, S, S, and ₹799: asks, ₹799 was something else', () => {
      expect(sure(799, [S(), U(), S(), S(), S()])).toBeNull()
    })

    it('five under Other: asks', () => {
      expect(sure(NEW, [O(), O(1), O(2), O(3), O(4)])).toBeNull()
    })

    it('F F F F F, set to Always ask: asks', () => {
      expect(sure(NEW, [F(), F(1), F(2), F(3), F(4)], 'always-ask')).toBeNull()
    })
  })

  it(`counts day ${RECENT_DAYS} before today, and not day ${RECENT_DAYS + 1}, whatever the time`, () => {
    const lastOf = (days: number, time: [number, number]) => {
      const at = new Date(2027, 0, 1 - days, ...time)
      return [...pastOf([F(), F(), S(), S()]).slice(0, 3), { id: 0, amount: 100, categoryId: FOOD, occurredAt: at }]
    }
    expect(sureOf(NEW, lastOf(RECENT_DAYS, [0, 0]))).toBe(FOOD)
    expect(sureOf(NEW, lastOf(RECENT_DAYS, [23, 59]))).toBe(FOOD)
    expect(sureOf(NEW, lastOf(RECENT_DAYS + 1, [23, 59]))).toBeNull()
    expect(recentSince(NOW)).toEqual(new Date(2027, 0, 1 - RECENT_DAYS))
  })

  it('leaves out an expense dated after today, and counts one of later today', () => {
    const inFuture = (days: number): PastExpense => ({
      id: 99,
      amount: 200,
      categoryId: SHOPPING,
      occurredAt: daysAgo(-days),
    })
    // F F S F, and a Shopping expense dated 30 days ahead: it is not the newest.
    const past = [...pastOf([F(), F(), S(), F()]), inFuture(30)]
    expect(sureOf(NEW, past)).toBe(FOOD)
    // Tomorrow is not recent either; later today is.
    expect(sureOf(NEW, [...pastOf([F(), F(), S(), F()]), inFuture(1)])).toBe(FOOD)
    const laterToday = { ...inFuture(0), occurredAt: new Date(2027, 0, 1, 23, 59) }
    expect(sureOf(NEW, [...pastOf([F(), F(), S(), F()]), laterToday])).toBeNull()
  })

  it('looks at the fifth and not the sixth', () => {
    // F S S F S | F: the third Food is sixth.
    expect(sure(NEW, [F(), S(), S(), F(), S(), F()])).toBeNull()
    // F S S F F | S: the third Food is fifth.
    expect(sure(NEW, [F(), S(), S(), F(), F(), S()])).toBe(FOOD)
  })

  it('is sure with three or four recent expenses, when three agree', () => {
    expect(sure(NEW, [F(), F(), F()])).toBe(FOOD)
    expect(sure(NEW, [F(), S(), F(), F()])).toBe(FOOD)
    expect(sure(NEW, [F(), F()])).toBeNull()
    expect(sure(NEW, [F(), S(), F(), S()])).toBeNull()
  })

  it('needs the newest in the category: four of five are not enough', () => {
    expect(sure(NEW, [S(), F(), F(), F(), F()])).toBeNull()
    expect(sure(NEW, [F(), S(), F(), F(), F()])).toBe(FOOD)
  })

  it('counts Other and no category among the five, and never learns them', () => {
    expect(sure(NEW, [F(), O(), [150, null], F(), F()])).toBe(FOOD)
    expect(sure(NEW, [F(), O(), [150, null], F(), S(), F()])).toBeNull()
    expect(sure(NEW, [[150, null], [160, null], [170, null], F(), S()])).toBeNull()
    expect(sure(NEW, [O(), O(1), O(2), F(), S()])).toBeNull()
  })

  it('gives nothing when a past expense of this amount is in another category, or in none, however old', () => {
    const recent = pastOf([S(), S(), F(101), S(), F(102)])
    expect(sureOf(NEW, recent)).toBe(SHOPPING)
    expect(sureOf(101, recent)).toBeNull()
    for (const other of [UTILITIES, OTHER, null]) {
      expect(sureOf(NEW, [...recent, ...dated([[NEW, other, 900]])])).toBeNull()
    }
    expect(sureOf(NEW, [...recent, ...dated([[NEW, SHOPPING, 900]])])).toBe(SHOPPING)
  })

  it('orders by when it was spent, and two of one moment by id', () => {
    const moment = daysAgo(3)
    const past: PastExpense[] = [
      { id: 7, amount: 100, categoryId: SHOPPING, occurredAt: moment },
      { id: 8, amount: 100, categoryId: FOOD, occurredAt: moment },
      { id: 1, amount: 100, categoryId: FOOD, occurredAt: daysAgo(10) },
      { id: 2, amount: 100, categoryId: FOOD, occurredAt: daysAgo(9) },
    ]
    expect(sureOf(NEW, past)).toBe(FOOD)
    expect(
      sureOf(
        NEW,
        past.map((expense) => (expense.id === 8 ? { ...expense, id: 6 } : expense))
      )
    ).toBeNull()
  })

  it('goes by the date of the expense: one with none is never recent', () => {
    const undated = pastOf([F(), F(), S(), F()]).map((expense, index) => ({
      ...expense,
      occurredAt: index === 1 ? null : expense.occurredAt,
    }))
    expect(sureOf(NEW, undated)).toBeNull()
  })

  it('follows a chosen category first', () => {
    expect(sure(NEW, [S(), F(), F(), F()], { categoryId: UTILITIES })).toBe(UTILITIES)
  })

  it('is what isSureOfAnyAmount and anyAmountCategory follow', () => {
    const recent = pastOf([F(), F(), S(), F(), S()])
    expect(isSureOfAnyAmount({ setting: 'automatic', past: recent, otherCategoryId: OTHER, now: NOW })).toBe(true)
    expect(anyAmountCategory({ past: recent, otherCategoryId: OTHER, now: NOW })).toBe(FOOD)
    const corrected = pastOf([S(), F(), F(), F(), F()])
    expect(isSureOfAnyAmount({ setting: 'automatic', past: corrected, otherCategoryId: OTHER, now: NOW })).toBe(false)
    expect(anyAmountCategory({ past: corrected, otherCategoryId: OTHER, now: NOW })).toBeNull()
  })
})
