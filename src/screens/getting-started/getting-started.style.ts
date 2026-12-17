import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    paddingHorizontal: theme.legacy.space(4),
    paddingTop: theme.legacy.space(4),
  },
  header: {
    gap: theme.legacy.gap(1),
    marginBottom: theme.legacy.space(4),
  },
  checklistContainer: {
    gap: theme.legacy.gap(2),
  },
  buttonContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: theme.legacy.space(4),
  },
}))
