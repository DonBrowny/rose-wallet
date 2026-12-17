import { View, type StyleProp, type ViewStyle } from 'react-native'
import { shareWidths, styles, type ShareBarHeight, type SharePart } from './share-bar.styles'

export interface ShareBarProps {
  /** The categories, in the order they are drawn from the start. */
  parts: SharePart[]
  /** The whole the parts are a share of. Defaults to the sum of the parts, so the bar is full. */
  total?: number
  /** 6 (default) or 8 dp. */
  height?: ShareBarHeight
  /**
   * Read by TalkBack. Leave it out when a list beside the bar gives each category's share; the bar is
   * then hidden from TalkBack.
   */
  accessibilityLabel?: string
  /** Each part gets `${testID}-part-${index}`. */
  testID?: string
  /** Layout only: margins, width, flex. */
  style?: StyleProp<ViewStyle>
}

/** How spending splits between categories: one bar, a part per category in its colour. */
export function ShareBar({ parts, total, height = 6, accessibilityLabel, testID, style }: ShareBarProps) {
  const widths = shareWidths(parts, total)
  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const }

  return (
    <View
      {...a11y}
      testID={testID}
      style={[styles.track(height), style]}
    >
      {parts.map((part, index) =>
        widths[index] > 0 ? (
          <View
            key={index}
            testID={testID ? `${testID}-part-${index}` : undefined}
            style={styles.part(part.slot, widths[index])}
          />
        ) : null
      )}
    </View>
  )
}
