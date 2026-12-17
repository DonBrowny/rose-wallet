import { Text } from '@/ui/atoms/text/text'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles, type SwipeStampKind } from './swipe-stamp.styles'

const STAMP_LABELS: Record<SwipeStampKind, string> = {
  add: 'Add',
  skip: 'Skip',
}

export interface SwipeStampProps {
  kind: SwipeStampKind
  /** Position only, such as the top corner of the swipe card. The swipe fades the stamp in. */
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * The ADD or SKIP mark on a review card while it is swiped. The label token draws it in capitals, so
 * TalkBack reads "Add" and "Skip", not the letters.
 */
export function SwipeStamp({ kind, style, testID }: SwipeStampProps) {
  return (
    <View
      testID={testID}
      style={[styles.stamp(kind), style]}
    >
      <Text
        variant='label'
        weight='semibold'
        style={styles.label(kind)}
      >
        {STAMP_LABELS[kind]}
      </Text>
    </View>
  )
}
