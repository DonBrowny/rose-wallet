import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/73-Category-edit.html: parts 18 apart, 16 under the bar and 20 from the sides. The
// preview card is padded 14 with its parts 14 apart; its tile is the large 46 one (DESIGN-TODO item 13). Labels sit 8
// above the icons and 10 above the colours. The delete line's note is drawn 6 into the 44 dp button above it. Save
// alone in the footer.
export const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    gap: 18,
    paddingTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: 28,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
  },
  // Both shrink from their own width; the chip, at ten times the rate, gives up its room before the name does.
  previewText: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  previewSubtitle: {
    marginTop: 2,
  },
  previewChip: {
    flexShrink: 10,
    minWidth: 96,
    maxWidth: '45%',
  },
  iconsLabel: {
    marginBottom: theme.spacing.xs,
  },
  coloursLabel: {
    marginBottom: 10,
  },
  deleteNote: {
    marginTop: -6,
  },
  loading: {
    flex: 1,
  },
  state: {
    flex: 1,
    paddingTop: 120,
    paddingHorizontal: theme.spacing.xxl,
  },
}))
