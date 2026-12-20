import type { Expense } from '@/types/expense'
import { summarizeMonth } from './summarize-month'

const now = new Date(2026, 7, 18, 9, 30)

function expense(amount: number, categoryName: string, day: number): Expense {
  return {
    id: 1,
    amount,
    merchantName: 'Uber',
    categoryName,
    categoryIcon: null,
    categoryColorSlot: 0,
    occurredAt: new Date(2026, 7, day, 8),
    source: 'sms',
  }
}

describe('summarizeMonth', () => {
  it('adds up the month, today and each category', () => {
    const expenses = [expense(480, 'Food', 18), expense(265, 'Transport', 18), expense(120, 'Food', 17)]

    expect(summarizeMonth(expenses, now)).toEqual({
      total: 865,
      count: 3,
      today: 745,
      categoryTotals: { Food: 600, Transport: 265 },
    })
  })

  it('is all zero for a month with no expenses', () => {
    expect(summarizeMonth([], now)).toEqual({ total: 0, count: 0, today: 0, categoryTotals: {} })
  })
})
