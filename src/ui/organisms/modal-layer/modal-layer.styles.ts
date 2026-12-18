import { StyleSheet } from 'react-native-unistyles'

// The screens keep a dialog 24 from the sides of the screen.
const DIALOG_MARGIN = 24

export const styles = StyleSheet.create((theme, rt) => ({
  root: {
    flex: 1,
  },
  // Centres the dialog over the scrim. Touches outside the dialog reach the scrim (box-none).
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: DIALOG_MARGIN,
    // The modal draws under the status and navigation bars, so a dialog keeps clear of them.
    paddingTop: rt.insets.top + theme.spacing.xl,
    paddingBottom: rt.insets.bottom + theme.spacing.xl,
  },
}))
