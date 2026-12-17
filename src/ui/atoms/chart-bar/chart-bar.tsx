import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles, type ChartBarState } from './chart-bar.styles'

export interface ChartBarProps {
  /** under: a past month within budget. over: a past month over budget. current: this month. */
  state: ChartBarState
  /** The bar's height in dp, scaled by the chart from the month's spend. */
  height: number
  /**
   * Read by TalkBack, such as "April, ₹61,840, over budget". Leave it out when a list beside the chart
   * says the same; the bar is then hidden from TalkBack.
   */
  accessibilityLabel?: string
  testID?: string
  /** Layout only: width, flex, margins. The bar fills the width of its parent. */
  style?: StyleProp<ViewStyle>
}

/** One month's bar in the History chart. The chart lays the bars out on a common baseline. */
export function ChartBar({ state, height, accessibilityLabel, testID, style }: ChartBarProps) {
  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const }

  return (
    <View
      {...a11y}
      testID={testID}
      style={[styles.bar(state, height), style]}
    />
  )
}
