import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

/** The state of a message format. */
export type PillStatus = 'needsReview' | 'inUse' | 'ignored'

interface StatusColors {
  /** The text and the icon. */
  content: ColorToken
  border: ColorToken
  /** undefined: no fill, the pill sits on the card behind it. */
  fill: ColorToken | undefined
}

// From design-handoff/html/screens/16-Message-formats.html. The Atoms board draws Ignored in textMuted
// with a textSubtle icon; the screen draws both in textSubtle.
export const STATUS_COLORS: Record<PillStatus, StatusColors> = {
  needsReview: { content: 'brandOnSelected', border: 'brandEdge', fill: 'surfaceSelected' },
  inUse: { content: 'brandLink', border: 'brandEdge', fill: undefined },
  ignored: { content: 'textSubtle', border: 'lineDefault', fill: undefined },
}

export const STATUS_ICON_SIZE = 12

// The screens draw it 4 px above and below and 9 px either side, with 10.5 px text. The type scale's
// only 11 px token is the upper-case label, so the text is meta (12 px), as on the Atoms board (11.5).
export const styles = StyleSheet.create((theme) => ({
  pill: (status: PillStatus) => {
    const { border, fill } = STATUS_COLORS[status]

    return {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 5,
      paddingVertical: theme.spacing.xxs,
      paddingHorizontal: 9,
      borderRadius: theme.radius.chip,
      borderWidth: 1,
      borderColor: theme.colors[border],
      backgroundColor: fill ? theme.colors[fill] : undefined,
    }
  },
  label: (status: PillStatus) => ({
    color: theme.colors[STATUS_COLORS[status].content],
  }),
}))
