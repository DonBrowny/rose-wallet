import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

/**
 * info: messages to review on Home (04), on surfaceSelected with a brandEdge border.
 * danger: the budget is used up (25), on dangerFill with a dangerEdge border.
 */
export type BannerTone = 'info' | 'danger'

interface BannerColors {
  fill: ColorToken
  border: ColorToken
  icon: ColorToken
  title: ColorToken
  text: ColorToken
  /** The action label and the chevron. */
  action: ColorToken
}

// From design-handoff/html/screens/04-Home.html and 25-Home-over.html. On the info banner the title is
// textPrimary and the second line textMuted; on the danger banner both are dangerText.
export const BANNER_COLORS: Record<BannerTone, BannerColors> = {
  info: {
    fill: 'surfaceSelected',
    border: 'brandEdge',
    icon: 'brandLink',
    title: 'textPrimary',
    text: 'textMuted',
    action: 'brandLink',
  },
  danger: {
    fill: 'dangerFill',
    border: 'dangerEdge',
    icon: 'dangerIcon',
    title: 'dangerText',
    text: 'dangerText',
    action: 'dangerText',
  },
}

// A 19 px icon and a 16 px chevron, 12 apart from the text, 13 above and below and 14 at the sides.
export const BANNER_ICON_SIZE = 19
export const BANNER_CHEVRON_SIZE = 16

// A banner keeps its fill when pressed (there is no pressed token for these fills), so it dims.
export const PRESSED_OPACITY = 0.85

export const styles = StyleSheet.create((theme) => ({
  banner: (tone: BannerTone, pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    borderColor: theme.colors[BANNER_COLORS[tone].border],
    backgroundColor: theme.colors[BANNER_COLORS[tone].fill],
    opacity: pressed ? PRESSED_OPACITY : 1,
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  // Only the colours: Text sets the font.
  title: (tone: BannerTone) => ({
    color: theme.colors[BANNER_COLORS[tone].title],
  }),
  body: (tone: BannerTone) => ({
    marginTop: 2,
    color: theme.colors[BANNER_COLORS[tone].text],
  }),
  action: (tone: BannerTone) => ({
    flexShrink: 0,
    color: theme.colors[BANNER_COLORS[tone].action],
  }),
}))
