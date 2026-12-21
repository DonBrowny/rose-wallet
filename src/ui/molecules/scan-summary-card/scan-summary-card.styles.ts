import { StyleSheet } from 'react-native-unistyles'

export const SCAN_ICON_SIZE = 13

// From design-handoff/html/screens/16-Message-formats.html: 13 by 14 padding, the scan line 10 below the text.
export const styles = StyleSheet.create(() => ({
  card: {
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  scan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 10,
  },
  scanText: {
    flexShrink: 1,
  },
}))
