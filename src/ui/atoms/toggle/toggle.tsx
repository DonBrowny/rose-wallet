import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { styles, TOGGLE_HIT_SLOP } from './toggle.styles'

export interface ToggleProps {
  /** On or off. The toggle is controlled: it shows this value until the caller changes it. */
  value: boolean
  /** Called with the new value on a tap, or when TalkBack switches it. */
  onValueChange: (value: boolean) => void
  /** What the toggle switches, read by TalkBack. Give it unless a row around the toggle says it. */
  accessibilityLabel?: string
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** An on/off switch. On is brand, off is an inset track. TalkBack reads it as a switch. */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled = false, style, testID }: ToggleProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='switch'
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={TOGGLE_HIT_SLOP}
      onPress={() => onValueChange(!value)}
      style={[styles.track(value, disabled), style]}
    >
      <View style={styles.thumb(value, disabled)} />
    </Pressable>
  )
}
