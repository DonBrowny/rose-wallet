import { slotColors } from '@/theme/expense-tokens'
import { StyleSheet } from 'react-native-unistyles'

export const CATEGORY_CARD_ICON_SIZE = 18

// From design-handoff/html/screens/04-Home.html.
export const styles = StyleSheet.create((theme) => ({
  card: {
    // Starts at its content's width, so a longer name gets more room than a short one, up to a limit.
    flexGrow: 1,
    flexShrink: 1,
    maxWidth: '30%',
    paddingVertical: 12,
    // 11 in the markup, whose names are 10.5 px: ours are 12 and need the room at 393 dp.
    paddingHorizontal: 9,
  },
  look: {
    height: CATEGORY_CARD_ICON_SIZE,
    justifyContent: 'center',
  },
  letter: (slot: number) => ({
    color: slotColors(theme, slot).icon,
  }),
  amount: {
    marginTop: 9,
  },
  // The whole amount while the short one shows in its place.
  held: {
    opacity: 0,
  },
  short: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  name: {
    marginTop: 3,
  },
  bar: {
    marginTop: 9,
  },
}))
