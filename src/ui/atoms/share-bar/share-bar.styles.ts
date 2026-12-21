import { slotColors } from '@/theme/expense-tokens'
import { StyleSheet } from 'react-native-unistyles'

/** 6 on the Categories screen, 8 on the Atoms board. */
export type ShareBarHeight = 6 | 8

export interface SharePart {
  /** The category's colour slot, or null for the neutral look (Other and Uncategorized). */
  slot: number | null
  /** The category's amount, in any unit, as long as all parts and `total` use the same one. */
  value: number
}

/**
 * Each part's width in percent of the bar. Parts are measured against `total`, or against their sum
 * when there is no total. Parts at zero or below are left out. The widths never add up to more than 100.
 */
export function shareWidths(parts: SharePart[], total?: number): number[] {
  const values = parts.map((part) => Math.max(0, part.value))
  const sum = values.reduce((acc, value) => acc + value, 0)
  const whole = Math.max(sum, total ?? 0)
  if (whole <= 0) return values.map(() => 0)
  return values.map((value) => (value / whole) * 100)
}

// From design-handoff/html/screens/07-Categories.html: 6 high, the track in lineSubtle, the parts
// flush against each other. The Atoms board draws 8 on gaugeTrack; the screens win.
export const styles = StyleSheet.create((theme) => ({
  track: (height: ShareBarHeight) => ({
    height,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: theme.radius.chip,
    backgroundColor: theme.colors.lineSubtle,
  }),
  part: (slot: number | null, width: number) => ({
    width: `${width}%`,
    height: '100%',
    backgroundColor: slot === null ? theme.categoryNeutral.border : slotColors(theme, slot).icon,
  }),
}))
