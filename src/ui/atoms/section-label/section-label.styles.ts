import { typography } from '@/theme/scales'
import { MIN_TOUCH_TARGET } from '@/ui/atoms/text-button/text-button.styles'
import { StyleSheet } from 'react-native-unistyles'

// A TextButton is 44 high so it is easy to hit; its label is a caption. The row stays as high as the
// section label: the button gives back what it adds above and below its label.
export const ACTION_BLEED = -(MIN_TOUCH_TARGET - typography.caption.lineHeight) / 2

// From design-handoff/html/screens/04-Home.html: an 11 px uppercase label in textSubtle (the label
// token), the action at the far end. The Atoms board draws the label at 11.5, weight 600, 0.08em; the
// screens win.
export const styles = StyleSheet.create(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flexShrink: 1,
  },
  action: {
    marginVertical: ACTION_BLEED,
  },
}))
