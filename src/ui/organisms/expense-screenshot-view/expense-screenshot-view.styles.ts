import type { ScreenshotImage } from '@/types/screenshot'
import { StyleSheet } from 'react-native-unistyles'

export const BIN_ICON_SIZE = 19

// From screen 83: the image 14 under the bar and 20 from the sides, with a lineDefault edge, and the text 14 under it.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  // Lines the bin's icon up with the edge of the screen's content, as AppBar does with Back.
  bin: {
    marginRight: -12,
  },
  content: {
    gap: 14,
    paddingTop: 14,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28 + rt.insets.bottom,
  },
  frame: ({ width, height }: Pick<ScreenshotImage, 'width' | 'height'>) => ({
    aspectRatio: width / height,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.skeleton,
  }),
  image: {
    width: '100%',
    height: '100%',
  },
}))
