import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

/** default: an icon in brandLink and a chevron. danger: the title in dangerText, the icon in dangerIcon. */
export type SettingsRowTone = 'default' | 'danger'

// From design-handoff/html/screens/12-Settings.html: an 18 px icon, the title (13.5 px drawn, so body)
// and a meta subtitle in textSubtle, a badge, a 14 px chevron in iconSubtle. 12 apart, 12 above and
// below, 14 at the sides, at least 56 high.
export const SETTINGS_ROW_ICON_SIZE = 18
export const SETTINGS_ROW_CHEVRON_SIZE = 14
export const SETTINGS_ROW_MIN_HEIGHT = 56

/** The colour of the row's own icon. */
export function settingsRowIconColor(tone: SettingsRowTone): ColorToken {
  return tone === 'danger' ? 'dangerIcon' : 'brandLink'
}

export const styles = StyleSheet.create((theme) => ({
  // In a group card the row has no edge of its own; the card draws it. framed is a row on its own.
  row: (framed: boolean, pressed: boolean, divider: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: SETTINGS_ROW_MIN_HEIGHT,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: 14,
    backgroundColor: pressed ? theme.colors.statePressedBg : framed ? theme.colors.surface1 : undefined,
    borderWidth: framed ? 1 : 0,
    borderColor: theme.colors.lineDefault,
    borderRadius: framed ? theme.radius.md : 0,
    ...(divider && !framed ? { borderBottomWidth: 1, borderBottomColor: theme.colors.lineSubtle } : {}),
  }),
  text: {
    flex: 1,
    minWidth: 0,
  },
  // Only the colour: Text sets the font.
  title: (tone: SettingsRowTone) => ({
    color: tone === 'danger' ? theme.colors.dangerText : theme.colors.textPrimary,
  }),
  subtitle: {
    marginTop: 2,
  },
}))
