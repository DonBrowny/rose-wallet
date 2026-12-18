import { StyleSheet } from 'react-native-unistyles'

// Sizes from the view switch on 13-SMS-review: a 2 px inset well, options 5 × 8 around a 15 px icon,
// corners of radius.sm. The Atoms board draws 6 × 9 and 8 px corners; the screens win.
export const SEGMENT_ICON_SIZE = 15

// An option is about 25 high; this brings its touch target to 45.
export const SEGMENT_HIT_SLOP = { top: 10, bottom: 10, left: 0, right: 0 }

export const styles = StyleSheet.create((theme) => ({
  group: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: 2,
    padding: 2,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    backgroundColor: theme.colors.surfaceInset,
  },
  // Selected, an option is filled like a primary button, as 13 and 14 draw it (and the contrast answer:
  // a selected view switch is actionPrimaryBg, at least 4:1 against the screen). Not selected, it has no
  // fill of its own: the well shows through. A tap selects it at once, so there is no pressed look.
  option: (selected: boolean) => ({
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: theme.radius.sm,
    backgroundColor: selected ? theme.colors.actionPrimaryBg : undefined,
    alignItems: 'center',
    justifyContent: 'center',
  }),
}))
