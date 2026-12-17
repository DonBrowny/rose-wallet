import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { CircleCheck, TriangleAlert, type LucideIcon } from 'lucide-react-native'
import { StyleSheet } from 'react-native-unistyles'

/** info: something happened (5 expenses imported). warning: pay attention (over today's safe amount). */
export type ToastTone = 'info' | 'warning'

// Sizes from the Feedback block of the Molecules board: padding 13 15, a 17 dp icon 10 from the text.
const PADDING_VERTICAL = 13
const PADDING_HORIZONTAL = 15
const GAP = 10
export const TOAST_ICON_SIZE = 17

export const TOAST_ICON: Record<ToastTone, LucideIcon> = {
  info: CircleCheck,
  warning: TriangleAlert,
}

export const TOAST_ICON_COLOR: Record<ToastTone, ColorToken> = {
  info: 'brandLink',
  warning: 'warningIcon',
}

export const styles = StyleSheet.create((theme) => {
  const looks = {
    info: { backgroundColor: theme.colors.surfaceSelected, borderColor: theme.colors.brandEdge },
    warning: { backgroundColor: theme.colors.warningFill, borderColor: theme.colors.warningEdge },
  }
  const textColors = {
    info: theme.colors.brandOnSelected,
    warning: theme.colors.warningText,
  }

  return {
    toast: (tone: ToastTone) => ({
      flexDirection: 'row',
      alignItems: 'center',
      gap: GAP,
      paddingVertical: PADDING_VERTICAL,
      paddingHorizontal: PADDING_HORIZONTAL,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      ...looks[tone],
    }),
    // Only the colour: Text sets the font.
    message: (tone: ToastTone) => ({
      flex: 1,
      color: textColors[tone],
    }),
  }
})
