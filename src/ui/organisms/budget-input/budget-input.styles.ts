import { spacing, type TypeToken } from '@/theme/scales'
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
}

// Sizes from the markup, rounded to the type scale: page draws ₹ at 30 and the amount at 56, sheet
// draws ₹ at 24 and the amount at 46. The line under the amount is 12.5 in both.
export const BUDGET_INPUT_METRICS: Record<BudgetInputLayout, BudgetInputMetrics> = {
  page: { currency: 'headingLg', amount: 'amountXl', hintTone: 'subtle' },
  sheet: { currency: 'headingMd', amount: 'amountLg', hintTone: 'muted' },
}

// The markup draws the slider 28 high; ours is 44, so the whole height takes touches. The margins
// round it give back the extra 8 on each side, so the slider's track sits where the screens draw it.
const SLIDER_EXTRA = 8

// The default range and presets, from both screens: ₹10,000 to ₹2,00,000 in steps of ₹2,500.
export const BUDGET_RANGE = { minimumValue: 10000, maximumValue: 200000, step: 2500 } as const
export const BUDGET_PRESETS = [40000, 60000, 85000, 120000] as const

// Between the preset chips, across and down. The same in every theme.
export const PRESET_GAP = spacing.xs
// The grid's columns, when the presets do not fit in one row.
export const PRESET_COLUMNS = 2
// Room for rounding when the widths are added up: a row that fits only by less than this is laid out
// as a grid, never as a row that sticks out.
const FIT_EPSILON = 0.01

/**
 * How the preset chips are laid out (design decision of 2026-12-18, DESIGN-TODO item 9, for 02 and
 * 06): in one row if they all fit at their own widths, otherwise in two columns of equal width (2 × 2
 * for the four presets). Never a ragged 3 + 1 row. `unmeasured` until the row and every chip have a
 * width: the presets stay hidden until then.
 */
export type PresetLayout = 'unmeasured' | 'row' | 'grid'

/**
 * Decides the presets' layout from measured widths (`onLayout`), not from the screen's width: the
 * body font, and so the chips' widths, differ by theme. `rowWidth` is the room the presets have,
 * `chipWidths` each chip's own width (0 or missing: not measured yet).
 */
export function presetLayout(rowWidth: number, chipWidths: readonly (number | undefined)[]): PresetLayout {
  if (rowWidth <= 0 || chipWidths.length === 0) return 'unmeasured'
  if (chipWidths.some((width) => width == null || width <= 0)) return 'unmeasured'
  const needed = chipWidths.reduce<number>((sum, width) => sum + (width ?? 0), 0) + PRESET_GAP * (chipWidths.length - 1)
  return needed <= rowWidth + FIT_EPSILON ? 'row' : 'grid'
}

/** The presets in rows of `PRESET_COLUMNS`, for the grid. The last row may be short. */
export function presetRows<T>(presets: readonly T[]): T[][] {
  const rows: T[][] = []
  for (let start = 0; start < presets.length; start += PRESET_COLUMNS) {
    rows.push(presets.slice(start, start + PRESET_COLUMNS))
  }
  return rows
}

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
  // The presets' box: its width is the room the presets have. Hidden (and not touchable, see the
  // component) until the chips are measured, so the wrong layout never shows for a frame.
  presets: (shown: boolean) => ({
    alignSelf: 'stretch',
    gap: PRESET_GAP,
    opacity: shown ? 1 : 0,
  }),
  // One row, at the chips' own widths. Only used when they fit, so it never wraps.
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: PRESET_GAP,
  },
  // A grid cell: every cell of a row gets the same share of it (flexBasis 0), so the chips, stretched
  // to their cells, are of equal width.
  presetCell: {
    flex: 1,
  },
  // A copy of the chips at their own widths, laid over the presets and never seen, so they can be
  // measured whatever the layout. It wraps rather than sticking out of a narrow box; it is out of the
  // flow (absolute), so its height does not count. Its chips do not shrink, so each reports its own width.
  presetMeasure: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: PRESET_GAP,
    opacity: 0,
  },
  presetMeasureItem: {
    flexShrink: 0,
  },
}))
