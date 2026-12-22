import { StyleSheet } from 'react-native-unistyles'

export const MERGE_ICON_SIZE = 17

// From design-handoff/html/screens/37-Import-merchants.html: a surface1 card padded 14, 10 between its parts.
// The name 14.5 px at 600 (title, semibold) with the count 11.5 px (meta) in textSubtle 2 below, and a Rename
// button that gives back its padding (-10 above, -8 at the end). Renaming, the field and a filled 44 dp Save
// button 8 apart, the count 6 below. The merge suggestion is a surfaceSelected row with a brandEdge edge,
// padded 10 by 12. Chips 6 apart.
export const styles = StyleSheet.create((theme) => ({
  card: {
    padding: 14,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.xs,
  },
  title: {
    flex: 1,
    minWidth: 0,
  },
  count: {
    marginTop: 2,
  },
  renameButton: {
    marginTop: -10,
    marginRight: -8,
  },
  renameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  nameField: {
    flex: 1,
  },
  countBelow: {
    marginTop: 6,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.brandEdge,
    backgroundColor: theme.colors.surfaceSelected,
  },
  suggestionText: {
    flex: 1,
    color: theme.colors.brandOnSelected,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
}))
