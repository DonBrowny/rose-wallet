import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { LucideIcon } from 'lucide-react-native'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import {
  BUTTON_ICON_SIZE,
  buttonContentColor,
  buttonHitSlop,
  labelVariant,
  styles,
  type ButtonKind,
  type ButtonSize,
} from './button.styles'

export interface ButtonProps {
  label: string
  onPress?: () => void
  /** Defaults to primary. */
  kind?: ButtonKind
  /** md (48 high, the default) or sm (40 high). Both take a touch of at least 44 dp. */
  size?: ButtonSize
  /** A Lucide icon before the label, in the label's colour. */
  icon?: LucideIcon
  /**
   * Draws only the icon, 18 from each side (onboarding's Back, 02 and 03). The label is not drawn: TalkBack
   * reads it.
   */
  iconOnly?: boolean
  /** Stretch across the parent. A button in a row of two takes `style={{ flex: 1 }}` instead. */
  fullWidth?: boolean
  disabled?: boolean
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** Read by TalkBack instead of the label. Only when the label alone does not say what the button does. */
  accessibilityLabel?: string
  accessibilityHint?: string
  /** The icon gets `${testID}-icon`. */
  testID?: string
  /** Layout only: margins, flex, alignSelf. */
  style?: StyleProp<ViewStyle>
}

/** A labelled button, in one of the design's kinds. Differences between themes come from tokens only. */
export function Button({
  label,
  onPress,
  kind = 'primary',
  size = 'md',
  icon,
  iconOnly = false,
  fullWidth = false,
  disabled = false,
  showPressed = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: ButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel ?? (iconOnly ? label : undefined)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={buttonHitSlop(size)}
      style={({ pressed }) => [
        styles.container(kind, size, pressed || showPressed, disabled, fullWidth, iconOnly),
        style,
      ]}
    >
      {({ pressed }) => {
        const color = buttonContentColor(kind, pressed || showPressed, disabled)

        return (
          <>
            {icon ? (
              <Icon
                testID={testID ? `${testID}-icon` : undefined}
                icon={icon}
                color={color}
                size={BUTTON_ICON_SIZE}
              />
            ) : null}
            {iconOnly ? null : (
              <Text
                variant={labelVariant(size)}
                weight='medium'
                numberOfLines={1}
                style={styles.label(color)}
              >
                {label}
              </Text>
            )}
          </>
        )
      }}
    </Pressable>
  )
}
