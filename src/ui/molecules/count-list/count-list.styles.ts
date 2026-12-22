import { StyleSheet } from 'react-native-unistyles'

export type CountTone = 'brand' | 'neutral' | 'warning'

// From design-handoff/html/screens/20-Import-result.html: rows 12 by 14, an 8 dp dot 10 before the label
// (13.5 px, so body), the count 20 px in display type (headingSm). Brand: a brand dot and the count in
// brandOnSelected. Neutral: lineStrong and textPrimary. Warning: warningIcon and warningText.
const DOT = { brand: 'brand', neutral: 'lineStrong', warning: 'warningIcon' } as const
const VALUE = { brand: 'brandOnSelected', neutral: 'textPrimary', warning: 'warningText' } as const

export const styles = StyleSheet.create((theme) => ({
  list: {
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  dot: (tone: CountTone) => ({
    width: 8,
    height: 8,
    borderRadius: theme.radius.chip,
    backgroundColor: theme.colors[DOT[tone]],
  }),
  label: {
    flex: 1,
  },
  value: (tone: CountTone) => ({
    color: theme.colors[VALUE[tone]],
  }),
}))
