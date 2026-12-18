import { Text } from '@/ui/atoms/text/text'
import { Toggle } from '@/ui/atoms/toggle/toggle'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './toggle-row.styles'

export interface ToggleRowProps {
  /** What the toggle switches: "Also use for all expenses from SUNRISE DAIRY". */
  label: string
  /** A second line: "6 past expenses, and new ones as they arrive". */
  description?: string
  /** On or off. The row is controlled: it shows this value until the caller changes it. */
  value: boolean
  /** Called with the new value on a tap anywhere on the row. */
  onValueChange: (value: boolean) => void
  disabled?: boolean
  /** In a card of its own (the default), or a plain row inside a card or sheet. */
  framed?: boolean
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The toggle gets `${testID}-toggle`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * A label, an optional second line and a toggle. The whole row is the switch: a tap anywhere turns it
 * on or off, and TalkBack reads the label and the state once. The second design round calls it SwitchRow.
 */
export function ToggleRow({
  label,
  description,
  value,
  onValueChange,
  disabled = false,
  framed = true,
  showPressed = false,
  testID,
  style,
}: ToggleRowProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='switch'
      accessibilityLabel={description ? `${label}, ${description}` : label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => [styles.row(framed, (pressed || showPressed) && !disabled), style]}
    >
      <View style={styles.text}>
        <Text
          weight='medium'
          style={styles.label(disabled)}
        >
          {label}
        </Text>
        {description ? (
          <Text
            variant='meta'
            tone='subtle'
            style={styles.description}
          >
            {description}
          </Text>
        ) : null}
      </View>
      {/* The row takes the touch and speaks for the toggle. */}
      <View
        pointerEvents='none'
        importantForAccessibility='no-hide-descendants'
      >
        <Toggle
          testID={testID ? `${testID}-toggle` : undefined}
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
        />
      </View>
    </Pressable>
  )
}
