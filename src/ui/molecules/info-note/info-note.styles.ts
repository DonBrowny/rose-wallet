import { StyleSheet } from 'react-native-unistyles'

/**
 * default: a surface1 card, as on History (09) and the Molecules board.
 * inset: a surfaceInset well, as the privacy note on Settings (12) and About (55).
 */
export type InfoNoteTone = 'default' | 'inset'

// From design-handoff/html/screens/09-History.html: a 15 px icon in brandLink, 11 before the text and
// 2 lower than its top, text at 12 px (meta), line height 1.55, textMuted. The link is brandLink,
// weight 500. The board and 12-Settings pad the note 13 by 14.
export const INFO_NOTE_ICON_SIZE = 15

export const styles = StyleSheet.create((theme) => ({
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  // The whole card is the link's touch target, pressed like a row.
  pressed: {
    backgroundColor: theme.colors.statePressedBg,
  },
  icon: {
    marginTop: 2,
  },
  text: {
    flex: 1,
  },
}))
