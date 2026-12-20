import type { AppTheme } from '@/theme/light'
import { VIEW_HEIGHT, VIEW_WIDTH } from '@/ui/organisms/budget-gauge/budget-gauge.styles'
import { StyleSheet } from 'react-native-unistyles'

export function arcColorProps(theme: AppTheme) {
  return { color: theme.colors.skeleton }
}

// From design-handoff/html/screens/26-Home-loading.html.
export const styles = StyleSheet.create((theme) => ({
  arc: {
    width: '100%',
    aspectRatio: VIEW_WIDTH / VIEW_HEIGHT,
  },
  figures: {
    alignItems: 'center',
    gap: 10,
    marginTop: -104,
  },
  pill: {
    marginTop: theme.spacing.xxs,
  },
  strip: {
    marginTop: 30,
  },
  label: {
    marginTop: 26,
  },
  categories: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 13,
  },
  category: {
    flex: 1,
  },
  rows: {
    marginTop: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: 11,
  },
  rowText: {
    flex: 1,
    gap: 7,
  },
}))
