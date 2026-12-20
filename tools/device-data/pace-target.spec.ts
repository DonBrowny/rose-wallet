import { paceLabel } from '@/ui/organisms/budget-gauge/budget-gauge'
import { paceState, type DayInput } from '@/theme/pace'
import { expectedPace, PACE_PILL_PATTERN, pacePillText, paceSpend, type PaceTarget } from './pace-target'

const BUDGET = 60000
const TARGETS: PaceTarget[] = ['under', 'on', 'ahead']

function everyDay(daysInMonth: number): DayInput[] {
  return Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, daysInMonth }))
}

describe('paceSpend', () => {
  it.each([28, 29, 30, 31])('lands on the target from day 4 to the second-to-last, in a %i-day month', (length) => {
    for (const days of everyDay(length).filter(({ day }) => day >= 4 && day < length)) {
      for (const target of TARGETS) {
        const spent = paceSpend(target, BUDGET, days)
        expect({ ...days, target, state: expectedPace(spent, BUDGET, days) }).toEqual({
          ...days,
          target,
          state: target,
        })
        expect(spent).toBeGreaterThanOrEqual(0)
        expect(spent).toBeLessThanOrEqual(BUDGET)
      }
    }
  })

  it('is fresh on days 1 to 3, as the app says', () => {
    for (const target of TARGETS) {
      expect(
        expectedPace(paceSpend(target, BUDGET, { day: 2, daysInMonth: 31 }), BUDGET, { day: 2, daysInMonth: 31 })
      ).toBe('fresh')
    }
  })

  it('cannot be ahead on the last day without going over', () => {
    const last = { day: 31, daysInMonth: 31 }
    expect(expectedPace(paceSpend('ahead', BUDGET, last), BUDGET, last)).not.toBe('ahead')
  })

  it('works with other budgets', () => {
    const days = { day: 12, daysInMonth: 30 }
    for (const budget of [5000, 23456, 250000]) {
      for (const target of TARGETS) expect(expectedPace(paceSpend(target, budget, days), budget, days)).toBe(target)
    }
  })
})

describe('pacePillText', () => {
  it("says what BudgetGauge's pill says, in every state", () => {
    const cases: [number, DayInput][] = [
      [1000, { day: 2, daysInMonth: 30 }],
      [10000, { day: 15, daysInMonth: 30 }],
      [30000, { day: 15, daysInMonth: 30 }],
      [45000, { day: 15, daysInMonth: 30 }],
      [70000, { day: 15, daysInMonth: 30 }],
      [500, { day: 30, daysInMonth: 30 }],
    ]
    const states = new Set<string>()
    for (const [spent, days] of cases) {
      const input = { spent, budget: BUDGET, ...days }
      const state = paceState(input)!
      states.add(state)
      expect(pacePillText(spent, BUDGET, days)).toBe(paceLabel(input, state))
      expect(pacePillText(spent, BUDGET, days)).toMatch(new RegExp(`^${PACE_PILL_PATTERN[state]}$`))
    }
    expect(states).toEqual(new Set(['fresh', 'under', 'on', 'ahead', 'over']))
  })
})
