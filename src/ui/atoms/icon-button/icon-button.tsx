import { Icon } from '@/ui/atoms/icon/icon'
import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import type { LucideIcon } from 'lucide-react-native'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { ICON_BUTTON_ICON_SIZE, iconButtonColor, styles } from './icon-button.styles'

export interface IconButtonProps {
  /** A Lucide icon component, such as `ArrowLeft` from lucide-react-native. */
  icon: LucideIcon
  /** What the button does, read by TalkBack. Required: the button has no text. */
  accessibilityLabel: string
  onPress?: () => void
  /** The icon's colour. Defaults to textPrimary, as the screens draw a Back button. */
  color?: ColorToken
  /** Icon size in dp. Defaults to 20. The button stays 44 × 44. */
  iconSize?: number
  /** An actionPrimaryBg fill, with the icon in actionPrimaryFg: the active view of a toggle. */
  selected?: boolean
  disabled?: boolean
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The icon gets `${testID}-icon`. */
  testID?: string
  /** Layout only: margins, alignSelf. */
  style?: StyleProp<ViewStyle>
}

/** A 44 × 44 button with only an icon: Back, History, Settings, a view toggle. */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  color = 'textPrimary',
  iconSize = ICON_BUTTON_ICON_SIZE,
  selected = false,
  disabled = false,
  showPressed = false,
  testID,
  style,
}: IconButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.container(selected, pressed || showPressed, disabled), style]}
    >
      <Icon
        testID={testID ? `${testID}-icon` : undefined}
        icon={icon}
        color={iconButtonColor(color, selected, disabled)}
        size={iconSize}
      />
    </Pressable>
  )
}
