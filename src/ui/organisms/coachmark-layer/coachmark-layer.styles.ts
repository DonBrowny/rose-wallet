import type { AppTheme } from '@/theme/light'
import { StyleSheet } from 'react-native-unistyles'
import { RING_GAP, RING_OUTSET, RING_WIDTH, TIP_MARGIN, type Box, type CoachmarkPlace } from './place-coachmark'

/** The corner of the element the tip points at. */
export type AnchorRadius = 'md' | 'fab'

/** The drawing's props that come from the theme: the scrim's colour, and the corner of the hole in it. */
export const scrimProps = (radius: AnchorRadius) => (theme: AppTheme) => ({
  fill: theme.colors.overlayScrim,
  radius: theme.radius[radius],
})

export const styles = StyleSheet.create((theme) => ({
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  anchor: ({ x, y, width, height }: Box) => ({
    position: 'absolute',
    left: x,
    top: y,
    width,
    height,
  }),
  // Two borders round the element, not a filled box: the element shows through the middle.
  ring: ({ x, y, width, height }: Box, radius: AnchorRadius) => ({
    position: 'absolute',
    left: x - RING_OUTSET,
    top: y - RING_OUTSET,
    width: width + 2 * RING_OUTSET,
    height: height + 2 * RING_OUTSET,
    borderRadius: theme.radius[radius] + RING_OUTSET,
    borderWidth: RING_WIDTH,
    borderColor: theme.colors.brand,
  }),
  ringGap: (radius: AnchorRadius) => ({
    flex: 1,
    borderRadius: theme.radius[radius] + RING_GAP,
    borderWidth: RING_GAP,
    borderColor: theme.colors.bgScreen,
  }),
  tip: ({ side, offset, maxHeight }: CoachmarkPlace) => ({
    position: 'absolute',
    left: TIP_MARGIN,
    right: TIP_MARGIN,
    maxHeight,
    ...(side === 'below' ? { top: offset } : { bottom: offset }),
  }),
}))
