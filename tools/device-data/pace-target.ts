// How much a pace seed spends this month, so that Home's pace pill shows the state it is named after. Worked out
// at load time with the app's own pace model (src/theme/pace.ts). Pure.
import { daysLeft, PACE_BAND, paceFraction, paceGap, paceState, type DayInput, type PaceState } from '@/theme/pace'

export type PaceTarget = 'under' | 'on' | 'ahead'

/** How far from the pace line each target aims, as a fraction of the budget (the band is PACE_BAND, 2 %). */
const UNDER_GAP = 0.06
const AHEAD_GAP = 0.08

/**
 * Spending this month that lands on `target`, in whole rupees. From day 4 to the second-to-last day it always
 * does. On days 1 to 3 the month is `fresh`, and on the last day nothing below the budget is ahead of pace:
 * the result is then what `target` would be on another day, and paceState says what it really is.
 */
export function paceSpend(target: PaceTarget, budget: number, days: DayInput): number {
  const pace = paceFraction(days)
  let fraction: number
  switch (target) {
    case 'on':
      fraction = pace
      break
    case 'under':
      // Spending cannot go below 0: as far under as possible, never inside the band.
      fraction = Math.max(0, pace - UNDER_GAP)
      break
    case 'ahead':
      // Ahead, but not over: halfway between the band's edge and the budget when there is little room.
      fraction = Math.min(pace + AHEAD_GAP, pace + (PACE_BAND + (1 - pace)) / 2)
      break
  }
  return Math.round(budget * fraction)
}

/** The pace state Home shows for this spending today, or null without a budget. */
export function expectedPace(spent: number, budget: number, days: DayInput): PaceState | null {
  return paceState({ spent, budget, ...days })
}

function rupees(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`
}

/**
 * What the pace pill says, as BudgetGauge's paceLabel words it. Kept here because that one lives in a component
 * file, which Node cannot load; pace-target.spec.ts checks the two agree.
 */
export function pacePillText(spent: number, budget: number, days: DayInput): string | null {
  const input = { spent, budget, ...days }
  const state = paceState(input)
  if (state === null) return null
  const gap = Math.abs(paceGap(input) ?? 0)
  switch (state) {
    case 'fresh': {
      const left = daysLeft(days)
      return `Fresh month · ${left} ${left === 1 ? 'day' : 'days'} to go`
    }
    case 'under':
      return `${rupees(gap)} under pace`
    case 'on':
      return 'On pace for the month'
    case 'ahead':
      return `${rupees(gap)} ahead of pace`
    case 'over':
      return `${rupees(spent - budget)} over budget`
  }
}

/** A Maestro pattern for a state's pill, for flows: the amount changes with the day. */
export const PACE_PILL_PATTERN: Record<PaceState, string> = {
  fresh: 'Fresh month · \\d+ days? to go',
  under: '₹[\\d,]+ under pace',
  on: 'On pace for the month',
  ahead: '₹[\\d,]+ ahead of pace',
  over: '₹[\\d,]+ over budget',
}
