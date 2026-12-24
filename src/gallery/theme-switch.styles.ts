import { light } from '@/theme/light'
import { StyleSheet } from 'react-native-unistyles'

// The bar is gallery chrome: always Light's colours, so it looks the same whichever theme the story is in. Its height
// must not change: the visual baselines of full-screen views would not match any more.
const chrome = {
  bar: light.colors.surfaceInset,
  border: light.colors.lineDefault,
  text: light.colors.textMuted,
  selected: light.colors.textPrimary,
  onSelected: light.colors.surface1,
}

export const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: chrome.bar,
    borderBottomWidth: 1,
    borderBottomColor: chrome.border,
  },
  option: (isSelected: boolean) => ({
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: isSelected ? chrome.selected : chrome.border,
    backgroundColor: isSelected ? chrome.selected : 'transparent',
  }),
  optionLabel: (isSelected: boolean) => ({
    fontSize: 13,
    fontWeight: '600',
    color: isSelected ? chrome.onSelected : chrome.text,
  }),
  canvas: {
    flex: 1,
    padding: 16,
    backgroundColor: theme.colors.bgScreen,
  },
  story: {
    flex: 1,
  },
}))
