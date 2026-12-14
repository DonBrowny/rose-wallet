import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  scroll: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    padding: theme.space(4),
    rowGap: theme.gap(2),
  },
  link: {
    textAlign: 'center',
    paddingVertical: theme.space(1),
  },
  question: {
    rowGap: theme.gap(1),
  },
  chip: {
    alignSelf: 'flex-start',
  },
  preview: {
    rowGap: theme.gap(1),
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: theme.gap(2),
  },
  previewText: {
    flex: 1,
  },
  buttons: {
    flexDirection: 'row',
    columnGap: theme.gap(1),
  },
  button: {
    flex: 1,
  },
}))
