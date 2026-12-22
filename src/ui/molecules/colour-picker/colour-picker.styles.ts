import { slotColors } from '@/theme/expense-tokens'
import { StyleSheet } from 'react-native-unistyles'

// From design-handoff/html/screens/73-Category-edit.html: the ten slots as 44 dp circles 10 apart, each the slot's
// tint with a 22 dp dot in its colour. The chosen one has a 2 dp brand ring 2 outside it. The markup wraps them, six
// to a row in its 356 dp; rows of six here, so every phone shows the same two rows.
export const COLOUR_PICKER_COLUMNS = 6
const SWATCH = 44
const DOT = 22
const RING_GAP = 2
const RING = 2

export const styles = StyleSheet.create((theme) => ({
  grid: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  swatch: (slot: number, pressed: boolean) => ({
    width: SWATCH,
    height: SWATCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.chip,
    backgroundColor: slotColors(theme, slot).tint,
    opacity: pressed ? 0.7 : 1,
  }),
  dot: (slot: number) => ({
    width: DOT,
    height: DOT,
    borderRadius: theme.radius.chip,
    backgroundColor: slotColors(theme, slot).icon,
  }),
  ring: {
    position: 'absolute',
    top: -(RING_GAP + RING),
    left: -(RING_GAP + RING),
    right: -(RING_GAP + RING),
    bottom: -(RING_GAP + RING),
    borderRadius: theme.radius.chip,
    borderWidth: RING,
    borderColor: theme.colors.brand,
  },
}))
