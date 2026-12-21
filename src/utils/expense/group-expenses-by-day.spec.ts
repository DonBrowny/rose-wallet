import type { Expense } from '@/types/expense'
import { groupExpensesByDay } from './group-expenses-by-day'

const NOW = new Date(2026, 7, 18, 20, 0)

function expense(id: number, amount: number, occurredAt: Date): Expense {
  return {
    id,
    amount,
    occurredAt,
    merchantName: `Shop ${id}`,
    categoryName: 'Groceries',
    categoryIcon: null,
    categoryColorSlot: 2,
    source: 'sms',
  }
}

describe('groupExpensesByDay', () => {
  it('puts expenses in days with their totals, newest first, keeping their order', () => {
    const days = groupExpensesByDay(
      [
        expense(1, 480, new Date(2026, 7, 18, 9, 12)),
        expense(2, 265, new Date(2026, 7, 18, 8, 40)),
        expense(3, 2140, new Date(2026, 7, 17, 19, 0)),
        expense(4, 1199, new Date(2026, 7, 4, 10, 0)),
        expense(5, 1640, new Date(2026, 7, 4, 0, 1)),
      ],
      NOW
    )

    expect(days.map(({ title, total, expenses }) => [title, total, expenses.map((e) => e.id)])).toEqual([
      ['Today', 745, [1, 2]],
      ['Yesterday', 2140, [3]],
      ['Tue, 4 Aug', 2839, [4, 5]],
    ])
  })

  it('names every day by its date in a past month', () => {
    const days = groupExpensesByDay([expense(1, 100, new Date(2026, 6, 31, 23, 59))], NOW)

    expect(days[0]).toMatchObject({ key: '2026-6-31', title: 'Fri, 31 Jul' })
  })

  it('has no days without expenses', () => {
    expect(groupExpensesByDay([], NOW)).toEqual([])
  })
})
