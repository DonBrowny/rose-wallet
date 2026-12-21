import { slotColors } from '@/theme/expense-tokens'
import { StyleSheet } from 'react-native-unistyles'

/** 2 under a category (Home tiles, Categories rows), 4 for the budget and the import progress. */
export type ProgressBarHeight = 2 | 4

/** A value from 0 to 1. Outside that, the nearest end. */
export function clampProgress(value: number): number {
  if (Number.isNaN(value)) return 0
  return Math.min(1, Math.max(0, value))
}

export const styles = StyleSheet.create((theme) => ({
  track: (height: ProgressBarHeight) => ({
    height,
    overflow: 'hidden',
    borderRadius: theme.radius.chip,
    backgroundColor: theme.colors.gaugeTrack,
  }),
  // The fill: the category's colour (null: the neutral look, Other and Uncategorized), or brand. Over budget (the monthly budget only) is danger.
  fill: (value: number, slot: number | null | undefined, over: boolean) => {
    let backgroundColor: string = theme.colors.brand
    if (slot === null) backgroundColor = theme.categoryNeutral.border
    else if (slot !== undefined) backgroundColor = slotColors(theme, slot).icon
    else if (over) backgroundColor = theme.colors.danger

    return {
      height: '100%',
      width: `${clampProgress(value) * 100}%`,
      borderRadius: theme.radius.chip,
      backgroundColor,
    }
  },
}))
