import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles, type DividerOrientation } from './divider.styles'

export interface DividerProps {
  /** horizontal (the default) between rows, vertical between cells of a strip. */
  orientation?: DividerOrientation
  /** Layout only, such as a left inset to line up with the text of a row. */
  style?: StyleProp<ViewStyle>
}

/** A 1 px lineSubtle rule between rows. It stretches across its parent. */
export function Divider({ orientation = 'horizontal', style }: DividerProps) {
  return (
    <View
      accessible={false}
      importantForAccessibility='no'
      style={[styles.divider(orientation), style]}
    />
  )
}
