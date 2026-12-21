import type { Budget } from '@/theme/pace'
import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/09-History.html: 116 high, the budget line 97 up, six bars 9 apart.
export const CHART_HEIGHT = 116
export const BUDGET_LINE = 97
const BAR_GAP = 9

export interface ChartScale {
  /** Each month's bar, in dp. */
  heights: number[]
  /** How far up the budget line is, in dp. Null without a budget. */
  line: number | null
}

/**
 * The bars and the budget line on one scale. The line is 97 up, as drawn, unless a month is so far over the budget
 * that its bar would leave the chart: then that bar fills the chart and the line comes down with the others.
 */
export function chartScale(totals: number[], budget: Budget): ChartScale {
  const max = Math.max(0, ...totals)
  const perRupee = budget
    ? Math.min(BUDGET_LINE / budget, max > 0 ? CHART_HEIGHT / max : Infinity)
    : max > 0
      ? BUDGET_LINE / max
      : 0
  return {
    heights: totals.map((total) => Math.round(total * perRupee)),
    line: budget ? Math.round(budget * perRupee) : null,
  }
}

export const styles = StyleSheet.create((theme) => ({
  chart: {
    height: CHART_HEIGHT,
  },
  line: (bottom: number) => ({
    position: 'absolute',
    left: 0,
    right: 0,
    bottom,
    height: 1,
    backgroundColor: theme.colors.lineStrong,
  }),
  lineLabel: (bottom: number) => ({
    position: 'absolute',
    right: 0,
    bottom: bottom + theme.spacing.xxs,
  }),
  bars: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: BAR_GAP,
  },
  column: {
    flex: 1,
  },
  months: {
    flexDirection: 'row',
    gap: BAR_GAP,
    marginTop: theme.spacing.xs,
  },
  month: (current: boolean) => ({
    flex: 1,
    color: current ? theme.colors.brandOnSelected : theme.colors.textSubtle,
  }),
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    marginTop: 14,
  },
  legendLine: {
    width: 14,
    height: 1,
    backgroundColor: theme.colors.lineStrong,
  },
  legendText: {
    flex: 1,
  },
  hint: {
    marginTop: theme.spacing.xs,
  },
}))
