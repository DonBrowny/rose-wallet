import { formatCurrency } from '@/utils/formatter/format-currency'
import { daysLeft, paceFraction, paceGap, paceState, safePerDay, spentFraction, tickLabelVisible } from './pace'

// The month the boards draw: a ₹60,000 budget in a 31-day month.
const august = { budget: 60000, daysInMonth: 31 }

// A 30-day month where the pace line on day 15 is exactly ₹30,000 and the 2 % band is exactly ₹1,200.
const even = { budget: 60000, day: 15, daysInMonth: 30 }

function rupees(amount: number): string {
  return formatCurrency(Math.round(Math.abs(amount))).replace(/\s/g, '')
}

describe('paceState', () => {
  // Rows of the pace table, with the numbers drawn in 21-Hero-states, 04-Home and Atoms.
  it.each([
    { state: 'fresh', spent: 0, day: 1, pill: null },
    { state: 'under', spent: 28900, day: 18, pill: '₹5,939' },
    { state: 'on', spent: 34900, day: 18, pill: null },
    { state: 'ahead', spent: 42800, day: 18, pill: '₹7,961' },
    { state: 'ahead', spent: 38420, day: 18, pill: '₹3,581' },
    { state: 'over', spent: 64300, day: 18, pill: null },
  ])('is $state with ₹$spent spent on day $day of 31', ({ state, spent, day, pill }) => {
    const input = { ...august, spent, day }

    expect(paceState(input)).toBe(state)
    if (pill) expect(rupees(paceGap(input)!)).toBe(pill)
  })

  it('shows "₹4,300 over budget" from spent minus budget', () => {
    expect(rupees(64300 - august.budget)).toBe('₹4,300')
  })

  describe('with no budget', () => {
    it.each([null, undefined, 0, -500, Number.NaN, Number.POSITIVE_INFINITY])('gives no verdict for %p', (budget) => {
      expect(paceState({ spent: 1000, budget, day: 18, daysInMonth: 31 })).toBeNull()
      expect(paceGap({ spent: 1000, budget, day: 18, daysInMonth: 31 })).toBeNull()
    })

    it('gives no verdict at ₹0 spent either', () => {
      expect(paceState({ spent: 0, budget: 0, day: 18, daysInMonth: 31 })).toBeNull()
    })
  })

  describe('when spent equals the budget', () => {
    it('is not over: nothing has gone past the budget yet', () => {
      expect(paceState({ ...august, spent: 60000, day: 18 })).toBe('ahead')
    })

    it('is on pace on the last day, where the pace line is the budget', () => {
      expect(paceState({ ...august, spent: 60000, day: 31 })).toBe('on')
    })

    it('is over one rupee later', () => {
      expect(paceState({ ...august, spent: 60001, day: 31 })).toBe('over')
    })
  })

  describe('the 2 % band', () => {
    it('counts the upper edge as on pace', () => {
      expect(paceState({ ...even, spent: 31200 })).toBe('on')
    })

    it('is ahead just past the upper edge', () => {
      expect(paceState({ ...even, spent: 31200.01 })).toBe('ahead')
    })

    it('counts the lower edge as on pace', () => {
      expect(paceState({ ...even, spent: 28800 })).toBe('on')
    })

    it('is under just past the lower edge', () => {
      expect(paceState({ ...even, spent: 28799.99 })).toBe('under')
    })

    it('is on pace exactly on the line', () => {
      expect(paceState({ ...even, spent: 30000 })).toBe('on')
    })
  })

  describe('the first days', () => {
    it('is fresh on day 3, however far from pace', () => {
      expect(paceState({ ...august, spent: 0, day: 3 })).toBe('fresh')
      expect(paceState({ ...august, spent: 20000, day: 3 })).toBe('fresh')
    })

    it('gives a verdict from day 4', () => {
      expect(paceState({ ...august, spent: 0, day: 4 })).toBe('under')
      expect(paceState({ ...august, spent: 20000, day: 4 })).toBe('ahead')
      expect(paceState({ ...august, spent: 7742, day: 4 })).toBe('on')
    })

    it('is over on day 1 once the budget is gone', () => {
      expect(paceState({ ...august, spent: 60001, day: 1 })).toBe('over')
    })

    it('is ahead, not fresh, once exactly the budget is spent', () => {
      expect(paceState({ ...august, spent: 60000, day: 1 })).toBe('ahead')
      expect(paceState({ ...august, spent: 60000, day: 3 })).toBe('ahead')
    })

    it('is still fresh on day 3 one paisa below the budget', () => {
      expect(paceState({ ...august, spent: 59999.99, day: 3 })).toBe('fresh')
    })
  })

  describe('the last day of the month', () => {
    it('is under below the budget by more than 2 %', () => {
      expect(paceState({ ...august, spent: 58799, day: 31 })).toBe('under')
    })

    it('is on pace within 2 % below the budget', () => {
      expect(paceState({ ...august, spent: 58800, day: 31 })).toBe('on')
    })
  })
})

describe('spentFraction', () => {
  it('is the share of the budget spent', () => {
    expect(spentFraction({ spent: 15000, budget: 60000 })).toBe(0.25)
  })

  it('is 1 when spent equals the budget', () => {
    expect(spentFraction({ spent: 60000, budget: 60000 })).toBe(1)
  })

  it('stays on the arc past the budget and below zero', () => {
    expect(spentFraction({ spent: 90000, budget: 60000 })).toBe(1)
    expect(spentFraction({ spent: -200, budget: 60000 })).toBe(0)
  })

  it.each([null, undefined, 0, -1])('is 0 with no budget (%p), not a division by zero', (budget) => {
    expect(spentFraction({ spent: 1000, budget })).toBe(0)
  })
})

describe('paceFraction', () => {
  it('is the day over the days in the month', () => {
    expect(paceFraction({ day: 1, daysInMonth: 31 })).toBeCloseTo(1 / 31)
    expect(paceFraction({ day: 15, daysInMonth: 30 })).toBe(0.5)
  })

  it('is 1 on the last day', () => {
    expect(paceFraction({ day: 31, daysInMonth: 31 })).toBe(1)
    expect(paceFraction({ day: 28, daysInMonth: 28 })).toBe(1)
  })

  it('stays on the arc for a day out of range', () => {
    expect(paceFraction({ day: 0, daysInMonth: 31 })).toBe(0)
    expect(paceFraction({ day: 40, daysInMonth: 31 })).toBe(1)
  })

  it('is 0 for a month with no days, not a division by zero', () => {
    expect(paceFraction({ day: 1, daysInMonth: 0 })).toBe(0)
  })
})

describe('daysLeft', () => {
  // User decision (2026-12-18): today counts, as 23-Home-empty does ("30 days to go" on 1 September).
  it('counts today: 30 on day 1 of a 30-day month', () => {
    expect(daysLeft({ day: 1, daysInMonth: 30 })).toBe(30)
  })

  it('is 14 on day 18 of 31', () => {
    expect(daysLeft({ day: 18, daysInMonth: 31 })).toBe(14)
  })

  it('is 1 on the last day, never 0', () => {
    expect(daysLeft({ day: 31, daysInMonth: 31 })).toBe(1)
    expect(daysLeft({ day: 28, daysInMonth: 28 })).toBe(1)
  })

  it('stays between 1 and the days in the month for a day out of range', () => {
    expect(daysLeft({ day: 40, daysInMonth: 31 })).toBe(1)
    expect(daysLeft({ day: 0, daysInMonth: 31 })).toBe(31)
    expect(daysLeft({ day: 1, daysInMonth: 0 })).toBe(1)
  })
})

describe('safePerDay', () => {
  // The boards draw these on the day with 13 days left. Counting today, that is day 19 of 31.
  it.each([
    { spent: 28900, day: 19, shown: '₹2,392' },
    { spent: 34900, day: 19, shown: '₹1,931' },
    { spent: 42800, day: 19, shown: '₹1,323' },
    { spent: 38420, day: 19, shown: '₹1,660' },
  ])('is $shown with ₹$spent spent on day $day of 31', ({ spent, day, shown }) => {
    expect(rupees(safePerDay({ ...august, spent, day })!)).toBe(shown)
  })

  it('is ₹2,000 on day 1 of a 30-day month, as 23-Home-empty shows ("30 days left")', () => {
    expect(safePerDay({ spent: 0, budget: 60000, day: 1, daysInMonth: 30 })).toBe(2000)
  })

  it('divides by the days left, today included: 14 on day 18 of 31', () => {
    expect(safePerDay({ ...august, spent: 38420, day: 18 })).toBeCloseTo(21580 / 14)
  })

  it('gives today everything left on the last day', () => {
    expect(safePerDay({ ...august, spent: 57000, day: 31 })).toBe(3000)
  })

  it('is 0 once the budget is spent or gone', () => {
    expect(safePerDay({ ...august, spent: 60000, day: 26 })).toBe(0)
    expect(safePerDay({ ...august, spent: 64300, day: 26 })).toBe(0)
  })

  it.each([null, undefined, 0])('is null with no budget (%p)', (budget) => {
    expect(safePerDay({ spent: 1000, budget, day: 18, daysInMonth: 31 })).toBeNull()
  })
})

describe('tickLabelVisible', () => {
  it('shows the label from 0.1 to 0.9, edges included', () => {
    expect(tickLabelVisible(0.1)).toBe(true)
    expect(tickLabelVisible(0.5)).toBe(true)
    expect(tickLabelVisible(0.9)).toBe(true)
  })

  it('hides the label near the ends of the arc', () => {
    expect(tickLabelVisible(0)).toBe(false)
    expect(tickLabelVisible(0.0999)).toBe(false)
    expect(tickLabelVisible(0.9001)).toBe(false)
    expect(tickLabelVisible(1)).toBe(false)
  })

  it('hides it on day 3 of 31 and shows it on day 4, as the start-of-month board does', () => {
    expect(tickLabelVisible(paceFraction({ day: 3, daysInMonth: 31 }))).toBe(false)
    expect(tickLabelVisible(paceFraction({ day: 4, daysInMonth: 31 }))).toBe(true)
  })

  it('hides it on the last day', () => {
    expect(tickLabelVisible(paceFraction({ day: 31, daysInMonth: 31 }))).toBe(false)
  })
})
