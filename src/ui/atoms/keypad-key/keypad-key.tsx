import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { Delete } from 'lucide-react-native'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { DELETE_ICON_SIZE, styles, type KeypadKeyKind } from './keypad-key.styles'

export interface KeypadKeyProps {
  /** digit (the default) shows `label`; delete shows the delete icon. */
  kind?: KeypadKeyKind
  /** The digit or the decimal point a digit key shows: "7", "0", "·". */
  label?: string
  onPress: () => void
  /** A long press on the delete key usually clears the whole amount. */
  onLongPress?: () => void
  disabled?: boolean
  /** Read by TalkBack instead of the label: give it for "·" ("Decimal point"). The delete key says "Delete". */
  accessibilityLabel?: string
  /** For stories and tests: draws the pressed fill without a touch. */
  testOnly_pressed?: boolean
  /** Layout from the keypad. A key fills its cell (flex 1). */
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** A key of the amount keypad: 52 high, no fill until pressed, then surfaceSelected. */
export function KeypadKey({
  kind = 'digit',
  label,
  onPress,
  onLongPress,
  disabled = false,
  accessibilityLabel,
  testOnly_pressed,
  style,
  testID,
}: KeypadKeyProps) {
  const isDelete = kind === 'delete'

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel ?? (isDelete ? 'Delete' : label)}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      testOnly_pressed={testOnly_pressed}
      style={({ pressed }) => [styles.key(pressed), style]}
    >
      {isDelete ? (
        <Icon
          icon={Delete}
          color={disabled ? 'actionDisabledFg' : 'textPrimary'}
          size={DELETE_ICON_SIZE}
        />
      ) : (
        <Text
          variant='keypad'
          style={styles.label(disabled)}
        >
          {label}
        </Text>
      )}
    </Pressable>
  )
}
