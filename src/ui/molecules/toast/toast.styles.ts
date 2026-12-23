import { CircleCheck, TriangleAlert, type LucideIcon } from 'lucide-react-native'
import { StyleSheet } from 'react-native-unistyles'

/**
 * info: something happened (5 expenses imported). warning: pay attention (over today's safe amount).
 * Both are drawn inverted; the tone picks the icon: a check or a triangle.
 */
export type ToastTone = 'info' | 'warning'

// Sizes from the Feedback block of the Molecules board: padding 13 15, a 17 dp icon 10 from the text.
const PADDING_VERTICAL = 13
const PADDING_HORIZONTAL = 15
const GAP = 10
export const TOAST_ICON_SIZE = 17

// The action (Undo) is a 44 dp touch target that does not make the toast taller: it gives back 12
// above and below, and 8 at the end, where its own padding already makes room.
const ACTION_HEIGHT = 44
const ACTION_PADDING = 12
const ACTION_OVERHANG = -12
const ACTION_END_OVERHANG = -8

// Placement, from the design answer on #139: 20 from the sides of the screen, 16 above the lowest
// fixed element (a footer bar, or the navigation bar when there is none).
export const TOAST_SIDE_MARGIN = 20
export const TOAST_GAP_ABOVE = 16

export const TOAST_ICON: Record<ToastTone, LucideIcon> = {
  info: CircleCheck,
  warning: TriangleAlert,
}

export const styles = StyleSheet.create((theme, rt) => ({
  // Inverted, like the Coachmark: a textPrimary ground, bgScreen text, and the dialog's elevation.
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingVertical: PADDING_VERTICAL,
    paddingHorizontal: PADDING_HORIZONTAL,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.textPrimary,
    ...theme.elevation.dialog,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
  },
  // Only the colour: Text sets the font.
  message: {
    flex: 1,
    color: theme.colors.bgScreen,
  },
  // Drawn like the Coachmark's Skip; pressed, like its Next: a bgScreen fill with textPrimary text.
  action: (pressed: boolean) => ({
    minHeight: ACTION_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: ACTION_PADDING,
    marginVertical: ACTION_OVERHANG,
    marginRight: ACTION_END_OVERHANG,
    borderRadius: theme.radius.sm,
    backgroundColor: pressed ? theme.colors.bgScreen : undefined,
  }),
  actionLabel: (pressed: boolean) => ({
    color: pressed ? theme.colors.textPrimary : theme.colors.bgScreen,
  }),
  // ToastHost: across the foot of the screen, above the footer, which has the navigation bar's inset in its height, or
  // above the navigation bar when there is no footer. freeHeight is the window's height less the toast's own: with very
  // large text a sheet can leave no room above it, and the toast then stays under the top of the screen.
  host: (footerHeight: number, freeHeight: number) => ({
    position: 'absolute',
    left: TOAST_SIDE_MARGIN,
    right: TOAST_SIDE_MARGIN,
    bottom: Math.min(
      Math.max(footerHeight, rt.insets.bottom) + TOAST_GAP_ABOVE,
      freeHeight - rt.insets.top - TOAST_GAP_ABOVE
    ),
  }),
}))
