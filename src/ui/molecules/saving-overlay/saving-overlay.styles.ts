import { StyleSheet } from 'react-native-unistyles'

// As far from the sides as a dialog, and its card.
const MARGIN = 24
const PADDING = 22
const MAX_WIDTH = 320

export const styles = StyleSheet.create((theme) => ({
  layer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: MARGIN,
  },
  card: {
    alignItems: 'center',
    maxWidth: MAX_WIDTH,
    paddingVertical: PADDING,
    paddingHorizontal: PADDING,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface2,
    ...theme.elevation.dialog,
  },
  title: {
    marginTop: theme.spacing.sm,
  },
  note: {
    marginTop: theme.spacing.xxs,
  },
}))
