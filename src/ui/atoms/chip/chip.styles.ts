import type { TypeToken } from '@/theme/scales'
import { StyleSheet } from 'react-native-unistyles'

/**
 * l (44 high) is the onboarding category picker, m (38) the board's chip, preset (38, smaller text and
 * padding) the budget presets on onboarding and the budget sheet, filter (34) the filters over a list, s (30)
 * the category picker under the review card.
 */
export type ChipSize = 'l' | 'm' | 'preset' | 'filter' | 's'

/**
 * choice: a chip the user selects. add: the dashed "Add your own" chip (03), which is never selected. new: the dashed
 * "+ New" at the end of a category picker (66), in brandLink.
 */
export type ChipKind = 'choice' | 'add' | 'new'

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
// board and screens/06-Home-budget-sheet (12.5 to 13 px; 8/14 padding, at least 38 high), filter from
// screens/16-Message-formats (the board draws filters 30 high; the screens win), s from screens/13-SMS-review (12 px). preset is the design decision of 2026-12-18
// (design-request/DESIGN-TODO.md, item 9) for the budget presets on 02 and 06: meta text and 12 at
// the sides, 38 high, so ₹40,000 · ₹60,000 · ₹85,000 · ₹1,20,000 fit in one row on most phones.
export const CHIP_METRICS: Record<ChipSize, ChipMetrics> = {
  l: { height: 44, paddingHorizontal: 15, paddingStartWithIcon: 12, gap: 8, iconSize: 17, text: 'body' },
  m: { height: 38, paddingHorizontal: 14, paddingStartWithIcon: 14, gap: 7, iconSize: 15, text: 'caption' },
  preset: { height: 38, paddingHorizontal: 12, paddingStartWithIcon: 12, gap: 7, iconSize: 15, text: 'meta' },
  filter: { height: 34, paddingHorizontal: 12, paddingStartWithIcon: 12, gap: 7, iconSize: 13, text: 'meta' },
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
  chip: (
    size: ChipSize,
    kind: ChipKind,
    selected: boolean,
    pressed: boolean,
    disabled: boolean,
    hasIcon: boolean,
    stretch: boolean
  ) => {
    const metrics = CHIP_METRICS[size]
    const isSelected = kind === 'choice' && selected

    // No fill at rest: the chip sits on whatever is behind it.
    let backgroundColor: string | undefined
    if (isSelected) backgroundColor = theme.colors.surfaceSelected
    else if (pressed) backgroundColor = theme.colors.statePressedBg

    return {
      flexDirection: 'row',
      alignItems: 'center',
      // A stretched chip fills the width it is given, with its label in the middle.
      alignSelf: stretch ? 'stretch' : 'flex-start',
      maxWidth: '100%',
      justifyContent: stretch ? 'center' : 'flex-start',
      gap: metrics.gap,
      minHeight: metrics.height,
      paddingStart: hasIcon ? metrics.paddingStartWithIcon : metrics.paddingHorizontal,
      paddingEnd: metrics.paddingHorizontal,
      borderRadius: theme.radius.chip,
      borderWidth: 1,
      borderStyle: kind === 'choice' ? 'solid' : 'dashed',
      borderColor: isSelected ? theme.colors.brandEdge : theme.colors.lineStrong,
      backgroundColor,
      opacity: disabled ? DISABLED_OPACITY : 1,
    }
  },
  // The round letter sits 3 nearer the edge than an icon (68: 8 against 11).
  letter: {
    marginStart: -3,
  },
  // The type comes from Text. The icon takes the same colour (see chipIconColor).
  label: (selected: boolean, kind: ChipKind = 'choice') => ({
    // A label too long for the row ends in an ellipsis.
    flexShrink: 1,
    color: kind === 'new' ? theme.colors.brandLink : selected ? theme.colors.brandOnSelected : theme.colors.textMuted,
  }),
}))

/** The icon follows the label: brandOnSelected when selected, brandLink on the new kind, textMuted otherwise. */
export function chipIconColor(selected: boolean, kind: ChipKind = 'choice') {
  if (kind === 'new') return 'brandLink' as const
  return selected ? ('brandOnSelected' as const) : ('textMuted' as const)
}
