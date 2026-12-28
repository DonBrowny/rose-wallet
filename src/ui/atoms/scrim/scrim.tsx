import { Pressable, View } from 'react-native'
import { styles } from './scrim.styles'

export interface ScrimProps {
  /** Called on a tap on the scrim, usually to close the sheet or dialog above it. */
  onPress?: () => void
  /** What a tap does, read by TalkBack. Only used with onPress. */
  accessibilityLabel?: string
  /**
   * Keeps the tap but hides the scrim from TalkBack, for a layer that has its own way out (a
   * dialog's Cancel and Back). Then TalkBack starts on the layer's content, not on the scrim.
   */
  hiddenFromTalkBack?: boolean
  /** Takes the taps and draws nothing: something behind it is the scrim already. Only used with onPress. */
  isClear?: boolean
  testID?: string
}

/**
 * The overlay.scrim layer behind every bottom sheet and dialog. It fills its parent and takes every
 * touch, so the screen behind it cannot be used. Render it before the sheet, so the sheet sits above.
 */
export function Scrim({
  onPress,
  accessibilityLabel = 'Close',
  hiddenFromTalkBack = false,
  isClear = false,
  testID,
}: ScrimProps) {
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

  if (hiddenFromTalkBack) {
    return (
      <Pressable
        testID={testID}
        accessible={false}
        importantForAccessibility='no-hide-descendants'
        accessibilityElementsHidden
        onPress={onPress}
        style={isClear ? styles.clear : styles.scrim}
      />
    )
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={isClear ? styles.clear : styles.scrim}
    />
  )
}
