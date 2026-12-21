import { StyleSheet } from 'react-native-unistyles'

export const READ_ICON_SIZE = 13

// From design-handoff/html/screens/18-Format-derived.html.
export const styles = StyleSheet.create((theme) => ({
  message: {
    paddingTop: 12,
    paddingHorizontal: 13,
  },
  read: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 11,
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderTopWidth: 1,
    borderTopColor: theme.colors.lineSubtle,
  },
  value: {
    flex: 1,
  },
}))
