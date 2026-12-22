import { StyleSheet } from 'react-native-unistyles'

export const DROP_ZONE_ICON_SIZE = 30
export const NOTE_ICON_SIZE = 15

// From design-handoff/html/screens/19-Import.html and the other import screens: the body padded 16 above and
// 20 at the sides, 14 between its parts, 28 below the last. The drop zone is a surfaceInset well with a dashed
// edge, radius lg, padded 26 / 18 / 22, its parts 10 apart and the button 6 further down. Links are 44 high.
// The result panels (32, 38, 39) start 36 below the app bar.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28,
    gap: 14,
  },
  builder: {
    flex: 1,
  },
  heading: {
    alignSelf: 'stretch',
  },
  dropZone: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 26,
    paddingHorizontal: 18,
    paddingBottom: 22,
  },
  chooseFile: {
    marginTop: 6,
  },
  links: {
    alignItems: 'flex-start',
  },
  panel: {
    paddingTop: 36,
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: 6,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  noteText: {
    flex: 1,
  },
  centred: {
    alignSelf: 'center',
  },
}))
