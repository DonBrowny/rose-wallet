import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { LucideIcon } from 'lucide-react-native'
import { Pressable, View, type AccessibilityActionEvent, type StyleProp, type ViewStyle } from 'react-native'
import { styles, TOAST_ICON, TOAST_ICON_SIZE, type ToastTone } from './toast.styles'

export interface ToastAction {
  /** A verb: "Undo", "View". */
  label: string
  onPress: () => void
}

export interface ToastProps {
  message: string
  /** Picks the icon: a check for info (default), a triangle for warning. */
  tone?: ToastTone
  /** Replaces the tone's icon. */
  icon?: LucideIcon
  /** One button at the end, such as Undo. */
  action?: ToastAction
  /** Offered to TalkBack as a "Dismiss" action on the message. ToastHost passes it. */
  onDismiss?: () => void
  /** Layout only: margins, position. */
  style?: StyleProp<ViewStyle>
  testID?: string
}

const DISMISS_ACTIONS = [{ name: 'dismiss', label: 'Dismiss' }]

/**
 * A short message about what just happened, drawn inverted (textPrimary ground, bgScreen text), with
 * an optional action. Show it with showToast and a ToastHost, which place it, time it and have
 * TalkBack read it.
 */
export function Toast({ message, tone = 'info', icon, action, onDismiss, style, testID }: ToastProps) {
  function handleAccessibilityAction(event: AccessibilityActionEvent) {
    if (event.nativeEvent.actionName === 'dismiss') onDismiss?.()
  }

  return (
    <View
      testID={testID}
      style={[styles.toast, style]}
    >
      <View
        accessible
        accessibilityLabel={message}
        accessibilityActions={onDismiss ? DISMISS_ACTIONS : undefined}
        onAccessibilityAction={handleAccessibilityAction}
        style={styles.content}
      >
        <Icon
          icon={icon ?? TOAST_ICON[tone]}
          color='bgScreen'
          size={TOAST_ICON_SIZE}
        />
        <Text
          variant='caption'
          style={styles.message}
        >
          {message}
        </Text>
      </View>
      {action ? (
        <Pressable
          accessibilityRole='button'
          onPress={action.onPress}
          style={({ pressed }) => styles.action(pressed)}
        >
          {({ pressed }) => (
            <Text
              variant='caption'
              weight='semibold'
              style={styles.actionLabel(pressed)}
            >
              {action.label}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  )
}
