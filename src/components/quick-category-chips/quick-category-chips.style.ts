import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    marginBottom: theme.legacy.space(2),
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.legacy.gap(1),
  },
  editButton: {
    padding: theme.legacy.space(1),
  },
}))
