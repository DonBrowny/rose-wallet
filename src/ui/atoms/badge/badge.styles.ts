import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

/**
 * neutral ("Draft"), selected ("3 to review") and danger ("Over budget") are on the Atoms board.
 * positive ("On") and warning ("Off") are drawn on the Settings screens (12, 22 and 56).
 */
export type BadgeTone = 'neutral' | 'selected' | 'positive' | 'warning' | 'danger'

interface BadgeColors {
  text: ColorToken
  border: ColorToken
  /** undefined: no fill. */
  fill: ColorToken | undefined
}

export const BADGE_COLORS: Record<BadgeTone, BadgeColors> = {
  neutral: { text: 'textMuted', border: 'lineStrong', fill: undefined },
  selected: { text: 'brandOnSelected', border: 'brandEdge', fill: 'surfaceSelected' },
  positive: { text: 'positiveText', border: 'positiveEdge', fill: 'positiveFill' },
  warning: { text: 'warningText', border: 'warningEdge', fill: 'warningFill' },
  danger: { text: 'dangerText', border: 'dangerEdge', fill: 'dangerFill' },
}

// The board and the screens draw it 3 px above and below and 8 px either side, with 10.5 px text. The
// type scale's only 11 px token is the upper-case label, so the text is meta (12 px).
export const styles = StyleSheet.create((theme) => ({
  badge: (tone: BadgeTone) => {
    const { border, fill } = BADGE_COLORS[tone]

    return {
      alignSelf: 'flex-start',
      paddingVertical: 3,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radius.chip,
      borderWidth: 1,
      borderColor: theme.colors[border],
      backgroundColor: fill ? theme.colors[fill] : undefined,
    }
  },
  label: (tone: BadgeTone) => ({
    color: theme.colors[BADGE_COLORS[tone].text],
  }),
}))
