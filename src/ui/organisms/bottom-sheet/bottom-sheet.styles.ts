import { StyleSheet } from 'react-native-unistyles'

// Sizes from the second-round sheets (screens 43, 60, 69–71): padding 10 20 20, a 36 × 4 grabber
// 16 above the label, the label 12 above the title, the title 14 above the content, the action pair
// 16 below it.
const PADDING_TOP = 10
const PADDING_BOTTOM = 20
const GRABBER_WIDTH = 36
const GRABBER_HEIGHT = 4
const GRABBER_GAP = 16
const LABEL_GAP = 12
const TITLE_GAP = 14
const ACTIONS_GAP = 16

export const styles = StyleSheet.create((theme, rt) => ({
  sheet: {
    backgroundColor: theme.colors.surface2,
    borderTopLeftRadius: theme.radius.xl,
    borderTopRightRadius: theme.radius.xl,
    paddingTop: PADDING_TOP,
    paddingHorizontal: theme.spacing.lg,
    // The sheet runs under the navigation bar, so its foot is padded by the bottom inset.
    paddingBottom: PADDING_BOTTOM + rt.insets.bottom,
  },
  grabber: {
    alignSelf: 'center',
    width: GRABBER_WIDTH,
    height: GRABBER_HEIGHT,
    borderRadius: theme.radius.chip,
    backgroundColor: theme.colors.lineStrong,
    marginBottom: GRABBER_GAP,
  },
  label: {
    marginBottom: LABEL_GAP,
  },
  title: {
    marginBottom: TITLE_GAP,
  },
  actions: {
    marginTop: ACTIONS_GAP,
  },
}))
