import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './brand-mark.styles'

export interface BrandMarkProps {
  /** Layout only: margins, alignSelf. */
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** Rose's mark: an 8 dp square in brand, rounded 2. Beside the month in the home bar. Hidden from TalkBack. */
export function BrandMark({ style, testID }: BrandMarkProps) {
  return (
    <View
      testID={testID}
      accessible={false}
      importantForAccessibility='no-hide-descendants'
      style={[styles.mark, style]}
    />
  )
}
