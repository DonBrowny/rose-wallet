import type { MonthTotal } from '@/types/expense'
import {
  monthChangeLabel,
  monthChangeText,
  monthDetailText,
  summarizeHistory,
  type HistoryMonth,
} from './month-history'

// March to August 2026, as on 09-History.
function sixMonths(...totals: number[]): MonthTotal[] {
  return totals.map((total, index) => ({ year: 2026, month: 2 + index, total, count: total > 0 ? 10 : 0 }))
}

function month(values: Partial<HistoryMonth>): HistoryMonth {
  return {
    year: 2026,
    month: 3,
    title: 'April 2026',
    label: 'Apr',
    total: 0,
    count: 104,
    change: null,
    overBy: null,
    current: false,
    ...values,
  }
}

describe('summarizeHistory', () => {
  it('compares six months with the budget and with each other, as screen 09 does', () => {
    const { months, average } = summarizeHistory(sixMonths(54200, 61840, 49300, 58750, 63120, 38420), 60000)

    expect(average).toBe(54272)
    expect(months.map(({ title }) => title)).toEqual([
      'March 2026',
      'April 2026',
      'May 2026',
      'June 2026',
      'July 2026',
      'August 2026',
    ])
    expect(months.map(({ label }) => label)).toEqual(['Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'])
    expect(months.map(({ change }) => change)).toEqual([null, 7640, -12540, 9450, 4370, -24700])
    expect(months.map(({ overBy }) => overBy)).toEqual([-5800, 1840, -10700, -1250, 3120, -21580])
    expect(months.map(({ current }) => current)).toEqual([false, false, false, false, false, true])
  })

  it('starts at the first month with an expense, and keeps an empty month after it', () => {
    const { months, average } = summarizeHistory(sixMonths(0, 0, 0, 3000, 0, 1500), 60000)

    expect(months.map(({ title }) => title)).toEqual(['June 2026', 'July 2026', 'August 2026'])
    expect(months.map(({ change }) => change)).toEqual([null, -3000, 1500])
    expect(average).toBe(1500)
  })

  it('keeps the current month at ₹0', () => {
    const { months } = summarizeHistory(sixMonths(0, 0, 0, 0, 3000, 0), 60000)

    expect(months.map(({ total, current }) => [total, current])).toEqual([
      [3000, false],
      [0, true],
    ])
  })

  it('has one month for a user with one month of data', () => {
    const { months, average } = summarizeHistory(sixMonths(0, 0, 0, 0, 0, 900), 60000)

    expect(months).toHaveLength(1)
    expect(months[0]).toMatchObject({ title: 'August 2026', change: null, current: true })
    expect(average).toBe(900)
  })

  it('is empty without an expense in any month', () => {
    expect(summarizeHistory(sixMonths(0, 0, 0, 0, 0, 0), 60000)).toEqual({ months: [], average: 0 })
  })

  it.each([undefined, null, 0])('has nothing over or under with %s for a budget', (budget) => {
    expect(summarizeHistory(sixMonths(100, 200), budget).months.map(({ overBy }) => overBy)).toEqual([null, null])
  })

  it('works in whole rupees, so the change and the difference match the totals shown', () => {
    const { months } = summarizeHistory(sixMonths(99.6, 200.4, 100.3), 100)

    expect(months.map(({ total }) => total)).toEqual([100, 200, 100])
    expect(months.map(({ change }) => change)).toEqual([null, 100, -100])
    expect(months.map(({ overBy }) => overBy)).toEqual([0, 100, 0])
  })
})

describe('monthChangeText and monthChangeLabel', () => {
  it.each([
    [null, 'baseline', null],
    [7640, '+₹7,640', '₹7,640 more than the month before'],
    [-12540, '−₹12,540', '₹12,540 less than the month before'],
    [0, 'no change', 'the same as the month before'],
  ])('says %s', (change, text, label) => {
    expect(monthChangeText(change)).toBe(text)
    expect(monthChangeLabel(change)).toBe(label)
  })
})

describe('monthDetailText', () => {
  it.each([
    ['over', { overBy: 1840 }, '104 expenses · over by ₹1,840'],
    ['under', { overBy: -5800 }, '104 expenses · under by ₹5,800'],
    ['exactly on budget', { overBy: 0 }, '104 expenses · on budget'],
    ['no budget', {}, '104 expenses'],
    ['one expense', { count: 1 }, '1 expense'],
    ['no expenses', { count: 0, overBy: -60000 }, 'No expenses'],
    ['the current month', { current: true, overBy: -21580 }, 'In progress · 14 days left'],
    ['the current month without a budget', { current: true }, 'In progress · 14 days left'],
    ['the current month over budget', { current: true, overBy: 1200 }, 'Over by ₹1,200 · 14 days left'],
  ])('%s', (_, values, text) => {
    expect(monthDetailText(month(values), 14)).toBe(text)
  })
})
