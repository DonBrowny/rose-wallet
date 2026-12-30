import { PRESSED_OPACITY } from '@/ui/atoms/button/button.styles'
import { StyleSheet } from 'react-native-unistyles'

export const CROSS_TARGET = 44
export const CROSS_ICON_SIZE = 12
export const CROSS_STROKE_WIDTH = 2.5
const DISC_SIZE = 20
const DISC_RING = 2
/** How far the target reaches over the preview's corner. */
const CROSS_REACH = 6
export const DRAFT_GAP = 8

// From screen 97: previews of 56, 8 apart, each with a 20 dp disc on its corner, in a ring of the ground's colour.
export const styles = StyleSheet.create((theme) => ({
  previews: {
    flexDirection: 'row',
    gap: DRAFT_GAP,
  },
  cross: {
    position: 'absolute',
    top: -CROSS_REACH,
    right: -CROSS_REACH,
    width: CROSS_TARGET,
    height: CROSS_TARGET,
    alignItems: 'flex-end',
  },
  disc: (pressed: boolean) => ({
    width: DISC_SIZE + 2 * DISC_RING,
    height: DISC_SIZE + 2 * DISC_RING,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: DISC_RING,
    borderColor: theme.colors.bgScreen,
    borderRadius: theme.radius.chip,
    backgroundColor: theme.colors.textPrimary,
    opacity: pressed ? PRESSED_OPACITY : 1,
  }),
}))
