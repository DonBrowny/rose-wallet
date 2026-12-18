import type { TypeToken } from '@/theme/scales'
import { StyleSheet } from 'react-native-unistyles'

/**
 * l (44 high) is the onboarding category picker, m (38) the board's chip and the budget sheet's
 * presets, sm (31) onboarding's budget presets, s (30) the filters and the category picker under the
 * review card.
 */
export type ChipSize = 'l' | 'm' | 'sm' | 's'

/** choice: a chip the user selects. add: the dashed "Add your own" chip, which is never selected. */
export type ChipKind = 'choice' | 'add'

// The smallest touch target (rule 5 of the design spec). A chip shorter than this gets the rest as hitSlop.
export const MIN_TOUCH_TARGET = 44

interface ChipMetrics {
  height: number
  paddingHorizontal: number
  /** l draws less padding on the icon's side (12, against 15 after the label). */
  paddingStartWithIcon: number
  gap: number
  iconSize: number
  text: TypeToken
}

// From design-handoff/html: l from screens/03-Onboarding-categories (13.5 px text), m from the Atoms
// board and screens/06-Home-budget-sheet (12.5 to 13 px; 8/14 padding, at least 38 high), sm from
// screens/02-Onboarding-budget (12.5 px; 7/13 padding, no height set, so about 31 high), s from
// screens/13-SMS-review and the board's filters (12 px).
export const CHIP_METRICS: Record<ChipSize, ChipMetrics> = {
  l: { height: 44, paddingHorizontal: 15, paddingStartWithIcon: 12, gap: 8, iconSize: 17, text: 'body' },
  m: { height: 38, paddingHorizontal: 14, paddingStartWithIcon: 14, gap: 7, iconSize: 15, text: 'caption' },
  sm: { height: 31, paddingHorizontal: 13, paddingStartWithIcon: 13, gap: 6, iconSize: 14, text: 'caption' },
  s: { height: 30, paddingHorizontal: 11, paddingStartWithIcon: 11, gap: 6, iconSize: 13, text: 'meta' },
}

/** The extra room above and below a chip, so its touch target is at least 44 dp high. */
export function chipHitSlop(size: ChipSize) {
  const extra = Math.max(0, (MIN_TOUCH_TARGET - CHIP_METRICS[size].height) / 2)
  return { top: extra, bottom: extra, left: 0, right: 0 }
}

// Screen 03 fades the chips that cannot be picked (four already chosen) to this opacity.
const DISABLED_OPACITY = 0.45

export const styles = StyleSheet.create((theme) => ({
  chip: (size: ChipSize, kind: ChipKind, selected: boolean, pressed: boolean, disabled: boolean, hasIcon: boolean) => {
    const metrics = CHIP_METRICS[size]
    const isSelected = kind === 'choice' && selected

    // No fill at rest: the chip sits on whatever is behind it.
    let backgroundColor: string | undefined
    if (isSelected) backgroundColor = theme.colors.surfaceSelected
    else if (pressed) backgroundColor = theme.colors.statePressedBg

    return {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: metrics.gap,
      minHeight: metrics.height,
      paddingStart: hasIcon ? metrics.paddingStartWithIcon : metrics.paddingHorizontal,
      paddingEnd: metrics.paddingHorizontal,
      borderRadius: theme.radius.chip,
      borderWidth: 1,
      borderStyle: kind === 'add' ? 'dashed' : 'solid',
      borderColor: isSelected ? theme.colors.brandEdge : theme.colors.lineStrong,
      backgroundColor,
      opacity: disabled ? DISABLED_OPACITY : 1,
    }
  },
  // Only the colour: the type comes from Text. The icon takes the same colour (see chipIconColor).
  label: (selected: boolean) => ({
    color: selected ? theme.colors.brandOnSelected : theme.colors.textMuted,
  }),
}))

/** The icon follows the label: brandOnSelected when selected, textMuted otherwise. */
export function chipIconColor(selected: boolean) {
  return selected ? ('brandOnSelected' as const) : ('textMuted' as const)
}
