import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  card: {
    rowGap: theme.gap(1.5),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: theme.gap(1),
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
    columnGap: theme.gap(1),
    padding: theme.space(2),
    borderRadius: 16,
    backgroundColor: theme.colors.accentPurple,
  },
  suggestionText: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.gap(1),
  },
}))
