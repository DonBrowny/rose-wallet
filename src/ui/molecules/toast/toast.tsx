import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { LucideIcon } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles, TOAST_ICON, TOAST_ICON_COLOR, TOAST_ICON_SIZE, type ToastTone } from './toast.styles'

export interface ToastProps {
  message: string
  /** Defaults to info. */
  tone?: ToastTone
  /** Replaces the tone's icon: a check for info, a triangle for warning. */
  icon?: LucideIcon
  /** Layout only: margins, position. */
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * A short message about what just happened, in the info or warning tone. TalkBack reads it when it
 * appears. Where it sits and how long it stays is up to the screen that shows it.
 */
export function Toast({ message, tone = 'info', icon, style, testID }: ToastProps) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={message}
      accessibilityLiveRegion='polite'
      style={[styles.toast(tone), style]}
    >
      <Icon
        icon={icon ?? TOAST_ICON[tone]}
        color={TOAST_ICON_COLOR[tone]}
        size={TOAST_ICON_SIZE}
      />
      <Text
        variant='caption'
        style={styles.message(tone)}
      >
        {message}
      </Text>
    </View>
  )
}
