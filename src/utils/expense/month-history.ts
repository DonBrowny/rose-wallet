import type { Budget } from '@/theme/pace'
import type { MonthTotal } from '@/types/expense'
import { daysLeftLabel } from '@/utils/date/days-left-label'
import { formatCurrency } from '@/utils/formatter/format-currency'

/** How many months History goes back, the current one included. */
export const HISTORY_MONTHS = 6

export interface HistoryMonth {
  year: number
  /** 0-11. */
  month: number
  /** "August 2026". */
  title: string
  /** "Aug". */
  label: string
  /** In whole rupees, so that every number on the screen adds up. */
  total: number
  count: number
  /** Rupees more (or, below zero, less) than the month before. Null for the first month. */
  change: number | null
  /** Rupees over the budget, or under it when below zero. Null without a budget. */
  overBy: number | null
  /** The month in progress. */
  current: boolean
}

export interface MonthHistory {
  /** Oldest first, from the first month with an expense. Empty when no month has any. */
  months: HistoryMonth[]
  /** The mean of those months, in whole rupees. */
  average: number
}

/**
 * The months of History against today's budget (the app keeps one budget, not one per month). `totals` come oldest
 * first and end with the current month. Months before the first expense are left out: they are not months of ₹0.
 */
export function summarizeHistory(totals: MonthTotal[], budget: Budget): MonthHistory {
  const first = totals.findIndex(({ count }) => count > 0)
  if (first === -1) return { months: [], average: 0 }

  const shown = totals.slice(first)
  const months = shown.map(({ year, month, total, count }, index): HistoryMonth => {
    const date = new Date(year, month, 1)
    const rupees = Math.round(total)
    return {
      year,
      month,
      title: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      label: date.toLocaleDateString('en-US', { month: 'short' }),
      total: rupees,
      count,
      change: index === 0 ? null : rupees - Math.round(shown[index - 1].total),
      overBy: budget ? rupees - Math.round(budget) : null,
      current: index === shown.length - 1,
    }
  })
  return { months, average: Math.round(months.reduce((sum, { total }) => sum + total, 0) / months.length) }
}

/** The change from the month before: "+₹7,640", "−₹12,540", "no change", and "baseline" for the first month. */
export function monthChangeText(change: number | null): string {
  if (change === null) return 'baseline'
  if (change === 0) return 'no change'
  return `${change > 0 ? '+' : '−'}${formatCurrency(Math.abs(change))}`
}

/** The same for TalkBack: "₹7,640 more than the month before". Null when there is nothing to compare. */
export function monthChangeLabel(change: number | null): string | null {
  if (change === null) return null
  if (change === 0) return 'the same as the month before'
  return `${formatCurrency(Math.abs(change))} ${change > 0 ? 'more' : 'less'} than the month before`
}

/** The line under a month: "104 expenses · over by ₹1,840", "In progress · 14 days left". */
export function monthDetailText({ count, overBy, current }: HistoryMonth, daysLeft: number): string {
  const isOver = overBy !== null && overBy > 0
  if (current) {
    return `${isOver ? `Over by ${formatCurrency(overBy)}` : 'In progress'} · ${daysLeftLabel(daysLeft)}`
  }
  if (count === 0) return 'No expenses'

  const expenses = `${count.toLocaleString('en-IN')} ${count === 1 ? 'expense' : 'expenses'}`
  if (overBy === null) return expenses
  if (overBy === 0) return `${expenses} · on budget`
  return `${expenses} · ${isOver ? 'over' : 'under'} by ${formatCurrency(Math.abs(overBy))}`
}
