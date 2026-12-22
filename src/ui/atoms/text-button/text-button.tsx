import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { LucideIcon } from 'lucide-react-native'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { styles, TEXT_BUTTON_ICON_SIZE, textButtonColor, type TextButtonTone } from './text-button.styles'

export interface TextButtonProps {
  label: string
  onPress?: () => void
  /** A Lucide icon before the label, in the label's colour. */
  icon?: LucideIcon
  /** brand (default) in brandLink; muted in textMuted; destructive in dangerOnBg. */
  tone?: TextButtonTone
  disabled?: boolean
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** Read by TalkBack instead of the label. Only when the label alone does not say what the button does. */
  accessibilityLabel?: string
  /** The icon gets `${testID}-icon`. */
  testID?: string
  /** Layout only: margins, alignSelf. */
  style?: StyleProp<ViewStyle>
}

/** A button drawn as a link: an optional icon and a 13 px label, with no fill. At least 44 high. */
export function TextButton({
  label,
  onPress,
  icon,
  tone = 'brand',
  disabled = false,
  showPressed = false,
  accessibilityLabel,
  testID,
  style,
}: TextButtonProps) {
  const color = textButtonColor(tone, disabled)

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.container(pressed || showPressed, disabled), style]}
    >
      {icon ? (
        <Icon
          testID={testID ? `${testID}-icon` : undefined}
          icon={icon}
          color={color}
          size={TEXT_BUTTON_ICON_SIZE}
        />
      ) : null}
      <Text
        variant='caption'
        weight='medium'
        style={styles.label(color)}
      >
        {label}
      </Text>
    </Pressable>
  )
}
