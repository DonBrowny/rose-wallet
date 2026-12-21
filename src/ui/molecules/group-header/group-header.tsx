import { Text } from '@/ui/atoms/text/text'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './group-header.styles'

export interface GroupHeaderProps {
  /** The day or period: "Today", "Yesterday", "Earlier". Drawn in capitals. */
  title: string
  /** The group's total, already formatted: "₹745". Left out when there is nothing to count. */
  total?: string
  testID?: string
  /** Layout only: margins, such as the space above a group. */
  style?: StyleProp<ViewStyle>
}

/**
 * The heading over a day's expenses: the date and the day's total. TalkBack reads it as one header,
 * "Today, ₹745".
 */
export function GroupHeader({ title, total, testID, style }: GroupHeaderProps) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole='header'
      accessibilityLabel={total ? `${title}, ${total}` : title}
      style={[styles.row, style]}
    >
      <Text
        variant='label'
        tone='subtle'
        numberOfLines={1}
        style={styles.title}
      >
        {title}
      </Text>
      <Text
        variant='meta'
        tone='subtle'
        tabular
        numberOfLines={1}
      >
        {total}
      </Text>
    </View>
  )
}
