import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    gap: theme.legacy.gap(2),
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.legacy.gap(1.5),
  },
  customInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.legacy.gap(1),
  },
  customInput: {
    flex: 1,
  },
  addButton: {
    padding: theme.legacy.space(2),
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.legacy.colors.primary,
  },
  addButtonDisabled: {
    borderColor: theme.legacy.colors.textMuted,
    opacity: 0.5,
  },
}))
