import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  scroll: {
    flex: 1,
    backgroundColor: theme.legacy.colors.background,
  },
  content: {
    padding: theme.legacy.space(4),
    rowGap: theme.legacy.gap(2),
  },
  link: {
    textAlign: 'center',
    paddingVertical: theme.legacy.space(1),
  },
  question: {
    rowGap: theme.legacy.gap(1),
  },
  chip: {
    alignSelf: 'flex-start',
  },
  preview: {
    rowGap: theme.legacy.gap(1),
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: theme.legacy.gap(2),
  },
  previewText: {
    flex: 1,
  },
  buttons: {
    flexDirection: 'row',
    columnGap: theme.legacy.gap(1),
  },
  button: {
    flex: 1,
  },
}))
