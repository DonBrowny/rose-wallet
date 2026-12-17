import { Pressable, View } from 'react-native'
import { styles } from './scrim.styles'

export interface ScrimProps {
  /** Called on a tap on the scrim, usually to close the sheet or dialog above it. */
  onPress?: () => void
  /** What a tap does, read by TalkBack. Only used with onPress. */
  accessibilityLabel?: string
  testID?: string
}

/**
 * The overlay.scrim layer behind every bottom sheet and dialog. It fills its parent and takes every
 * touch, so the screen behind it cannot be used. Render it before the sheet, so the sheet sits above.
 */
export function Scrim({ onPress, accessibilityLabel = 'Close', testID }: ScrimProps) {
  if (!onPress) {
    return (
      <View
        testID={testID}
        importantForAccessibility='no-hide-descendants'
        style={styles.scrim}
        // Takes the touch, so it does not reach the screen behind.
        onStartShouldSetResponder={() => true}
      />
    )
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={styles.scrim}
    />
  )
}
