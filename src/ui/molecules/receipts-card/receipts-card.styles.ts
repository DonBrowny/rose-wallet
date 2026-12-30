import { PRESSED_OPACITY } from '@/ui/atoms/button/button.styles'
import { StyleSheet } from 'react-native-unistyles'

export const CARD_PADDING = 14
export const PREVIEW_GAP = 9

// From screen 88: 14 padding, five places across the card with 9 between them, and the line 10 under them.
export const styles = StyleSheet.create({
  card: {
    padding: CARD_PADDING,
  },
  previews: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: PREVIEW_GAP,
  },
  place: (pressed: boolean) => ({
    flex: 1,
    opacity: pressed ? PRESSED_OPACITY : 1,
  }),
  kept: {
    marginTop: 10,
  },
})
