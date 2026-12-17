import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  container: {
    backgroundColor: theme.legacy.colors.accentGreen,
    height: 120,
    paddingHorizontal: theme.legacy.space(6),
    paddingVertical: theme.legacy.space(4),
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    ...theme.legacy.elevation[2],
  },
  content: {
    flexDirection: 'column',
    justifyContent: 'flex-end',
    height: '100%',
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.legacy.space(1),
  },
  waveEmoji: {
    fontSize: theme.legacy.typography.size.h5,
    marginLeft: theme.legacy.space(2),
  },
}))
