import { StyleSheet } from 'react-native-unistyles'

/** Where the content sits: a bottom sheet at the foot of the screen, a dialog in the middle. */
export type ModalPlacement = 'bottom' | 'center'

// The screens keep a dialog 24 from the sides of the screen.
const DIALOG_MARGIN = 24

export const styles = StyleSheet.create((theme, rt) => ({
  root: {
    flex: 1,
  },
  // Lays the content out over the scrim. Touches outside the content reach the scrim (box-none).
  content: (placement: ModalPlacement) =>
    placement === 'bottom'
      ? { flex: 1, justifyContent: 'flex-end' }
      : {
          flex: 1,
          justifyContent: 'center',
          paddingHorizontal: DIALOG_MARGIN,
          // The modal draws under the status and navigation bars, so a dialog keeps clear of them.
          paddingTop: rt.insets.top + theme.spacing.xl,
          paddingBottom: rt.insets.bottom + theme.spacing.xl,
        },
}))
