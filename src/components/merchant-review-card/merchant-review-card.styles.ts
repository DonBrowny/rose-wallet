import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  card: {
    rowGap: theme.legacy.gap(1.5),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: theme.legacy.gap(1),
  },
  title: {
    flex: 1,
  },
  nameInput: {
    flex: 1,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: theme.legacy.gap(1),
    padding: theme.legacy.space(2),
    borderRadius: 16,
    backgroundColor: theme.legacy.colors.accentPurple,
  },
  suggestionText: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.legacy.gap(1),
  },
}))
