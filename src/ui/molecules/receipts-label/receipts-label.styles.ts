import { StyleSheet } from 'react-native-unistyles'

export const LABEL_ICON_SIZE = 14

// From screens 88 and 97: the icon 7 before the label, and the previews 10 under it.
export const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 10,
  },
  title: {
    flex: 1,
  },
})
