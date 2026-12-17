import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.legacy.colors.background,
    padding: theme.legacy.space(4),
    gap: theme.legacy.gap(3),
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.legacy.space(2),
    gap: theme.legacy.gap(3),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  messageHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  content: {
    height: 400,
    alignItems: 'center',
  },
  footer: {
    flexDirection: 'row',
    gap: theme.legacy.gap(1),
    justifyContent: 'space-between',
    alignItems: 'center',
  },
}))
