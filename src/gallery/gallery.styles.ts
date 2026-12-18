import { StyleSheet } from 'react-native-unistyles'

// Gallery chrome: fixed colours, so it stays readable in every theme.
const chrome = {
  background: '#7F1D1D',
  text: '#FFFFFF',
  hint: '#FECACA',
} as const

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
