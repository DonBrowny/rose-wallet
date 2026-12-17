import { Text } from '@/ui/atoms/text/text'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './section-label.styles'

export interface SectionLabelProps {
  /** The section's name, such as "Recent". Drawn in capitals. */
  title: string
  /** The text button at the end of the row, such as "See all 34". Needs onAction. */
  actionLabel?: string
  onAction?: () => void
  /** The button gets `${testID}-action`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** The small capitals heading over a section of a screen, with an optional text button at the end. */
export function SectionLabel({ title, actionLabel, onAction, testID, style }: SectionLabelProps) {
  return (
    <View
      testID={testID}
      style={[styles.row, style]}
    >
      <Text
        variant='label'
        tone='subtle'
        accessibilityRole='header'
        numberOfLines={1}
        style={styles.title}
      >
        {title}
      </Text>
      {actionLabel && onAction ? (
        <TextButton
          testID={testID ? `${testID}-action` : undefined}
          label={actionLabel}
          onPress={onAction}
          style={styles.action}
        />
      ) : null}
    </View>
  )
}
