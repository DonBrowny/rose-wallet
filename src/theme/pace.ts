// The pace model behind the home meter. Pure functions: no theme, no dates, no database.
// The caller works out the day of the month and the budget; these only do the maths.

/**
 * Pace has five states. The colour meaning is the same in every theme:
 * under → positive · on and fresh → neutral · ahead (faster than the month allows) → warning ·
 * over (the budget is gone) → danger.
 */
export type PaceState = 'fresh' | 'under' | 'on' | 'ahead' | 'over'

/** Inside this fraction of the budget, either side of the pace line, the month counts as on pace. */
export const PACE_BAND = 0.02

/** Up to and including this day of the month it is too early for a verdict. */
export const FRESH_DAYS = 3

/** A budget the pace model can work with. `null`, `undefined`, 0 or less all mean "no budget". */
export type Budget = number | null | undefined

export interface SpendInput {
  /** Spent so far this month. */
  spent: number
  budget: Budget
}

export interface DayInput {
  /** Day of the month, 1 for the first. */
  day: number
  daysInMonth: number
}

export interface PaceInput extends SpendInput, DayInput {}

function usableBudget(budget: Budget): number | null {
  if (typeof budget !== 'number' || !Number.isFinite(budget) || budget <= 0) return null
  return budget
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** Fraction of the budget already spent, clamped to the arc (0 to 1). 0 when there is no budget. */
export function spentFraction({ spent, budget }: SpendInput): number {
  const total = usableBudget(budget)
  if (total === null) return 0
  return clamp01(spent / total)
}

/** Where the "you should be here" tick sits: day 1 of 31 is 1/31, the last day is 1. */
export function paceFraction({ day, daysInMonth }: DayInput): number {
  if (daysInMonth <= 0) return 0
  return clamp01(day / daysInMonth)
}

/**
 * How far spending is from the pace line, in rupees. Positive is ahead of pace, negative is under.
 * The pace pill shows its size ("₹5,939 under pace"). `null` when there is no budget.
 */
export function paceGap(input: PaceInput): number | null {
  const total = usableBudget(input.budget)
  if (total === null) return null
  return input.spent - total * paceFraction(input)
}

/**
 * The pace state for the month. `over` wins once spending passes the budget, on any day; spending
 * exactly the budget is not over. Up to day 3 it is `fresh` while spending is below the budget, and
 * `ahead` once spending reaches it. After that, within 2 % of the budget either side of the pace line
 * (edges included) is `on`.
 * `null` when there is no budget: there is no verdict, and home shows the "Set a budget" card instead.
 */
export function paceState(input: PaceInput): PaceState | null {
  const total = usableBudget(input.budget)
  const gap = paceGap(input)
  if (total === null || gap === null) return null
  if (input.spent > total) return 'over'
  if (input.day <= FRESH_DAYS) return input.spent < total ? 'fresh' : 'ahead'

  const band = total * PACE_BAND
  if (gap > band) return 'ahead'
  if (gap < -band) return 'under'
  return 'on'
}

/**
 * The days left in the month, today included: 30 on day 1 of a 30-day month, 14 on day 18 of 31, 1 on
 * the last day. Never 0 (user decision, 2026-12-18, as 23-Home-empty counts: "30 days to go" on
 * 1 September). The pill's "N days to go", safePerDay and the old budget card all count with this.
 */
export function daysLeft({ day, daysInMonth }: DayInput): number {
  return Math.max(1, Math.min(daysInMonth, daysInMonth - day + 1))
}

/**
 * What the month can still afford per day: what is left of the budget over the days left, today
 * included (daysLeft). Never below 0. On the last day all that is left is for today. `null` when
 * there is no budget.
 */
export function safePerDay(input: PaceInput): number | null {
  const total = usableBudget(input.budget)
  if (total === null) return null
  return Math.max(0, total - input.spent) / daysLeft(input)
}

/** Hide the tick label near the ends of the arc so it cannot clip. Visible from 0.1 to 0.9, edges included. */
export function tickLabelVisible(fraction: number): boolean {
  return fraction >= 0.1 && fraction <= 0.9
}
