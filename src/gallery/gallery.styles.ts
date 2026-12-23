import { light } from '@/theme/light'
import { StyleSheet } from 'react-native-unistyles'

// Gallery chrome: always Light's colours, so it looks the same whichever theme the story is in.
const chrome = {
  background: light.colors.dangerText,
  text: light.colors.actionDangerFg,
  hint: light.colors.dangerFill,
}

export const styles = StyleSheet.create((_theme, rt) => ({
  problem: {
    position: 'absolute',
    top: rt.insets.top + 8,
    left: 12,
    right: 12,
    gap: 4,
    padding: 12,
    borderRadius: 8,
    backgroundColor: chrome.background,
  },
  problemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: chrome.text,
  },
  problemText: {
    fontSize: 13,
    color: chrome.text,
  },
  problemHint: {
    fontSize: 12,
    color: chrome.hint,
  },
}))
