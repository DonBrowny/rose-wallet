import { StyleSheet } from 'react-native-unistyles'

// The bar is gallery chrome. Its colours are fixed, so it stays readable while the theme tokens change.
const chrome = {
  bar: '#F4F4F5',
  border: '#D4D4D8',
  text: '#3F3F46',
  selected: '#18181B',
  onSelected: '#FFFFFF',
} as const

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
