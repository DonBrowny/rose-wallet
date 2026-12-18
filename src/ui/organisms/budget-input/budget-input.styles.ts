import type { TypeToken } from '@/theme/scales'
import type { ChipSize } from '@/ui/atoms/chip/chip.styles'
import type { TextTone } from '@/ui/atoms/text/text.styles'
import { StyleSheet } from 'react-native-unistyles'

/**
 * page: onboarding's budget step (02-Onboarding-budget), with the largest amount. sheet: the edit
 * budget sheet on home (06-Home-budget-sheet).
 */
export type BudgetInputLayout = 'page' | 'sheet'

interface BudgetInputMetrics {
  /** The rupee sign before the amount. */
  currency: TypeToken
  amount: TypeToken
  hintTone: TextTone
  /** The preset chips: 31 high on onboarding (02), 38 on the sheet (06). */
  chip: ChipSize
}

// Sizes from the markup, rounded to the type scale: page draws ₹ at 30 and the amount at 56, sheet
// draws ₹ at 24 and the amount at 46. The line under the amount is 12.5 in both.
export const BUDGET_INPUT_METRICS: Record<BudgetInputLayout, BudgetInputMetrics> = {
  page: { currency: 'headingLg', amount: 'amountXl', hintTone: 'subtle', chip: 'sm' },
  sheet: { currency: 'headingMd', amount: 'amountLg', hintTone: 'muted', chip: 'm' },
}

// The markup draws the slider 28 high; ours is 44, so the whole height takes touches. The margins
// round it give back the extra 8 on each side, so the slider's track sits where the screens draw it.
const SLIDER_EXTRA = 8

// The default range and presets, from both screens: ₹10,000 to ₹2,00,000 in steps of ₹2,500.
export const BUDGET_RANGE = { minimumValue: 10000, maximumValue: 200000, step: 2500 } as const
export const BUDGET_PRESETS = [40000, 60000, 85000, 120000] as const

export const styles = StyleSheet.create((theme) => ({
  container: {
    alignSelf: 'stretch',
  },
  amount: (layout: BudgetInputLayout) => ({
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.xxs,
    marginBottom: layout === 'page' ? theme.spacing.xs : 0,
  }),
  // page: 22 below the line; sheet: 10 above it and 16 below.
  hint: (layout: BudgetInputLayout) =>
    layout === 'page' ? { marginBottom: 22 - SLIDER_EXTRA } : { marginTop: 10, marginBottom: 16 - SLIDER_EXTRA },
  // 18 (page) or 12 (sheet) between the slider and the chips.
  slider: (layout: BudgetInputLayout) => ({
    marginBottom: (layout === 'page' ? 18 : 12) - SLIDER_EXTRA,
  }),
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
}))
