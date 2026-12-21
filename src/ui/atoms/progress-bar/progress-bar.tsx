import { View, type StyleProp, type ViewStyle } from 'react-native'
import { clampProgress, styles, type ProgressBarHeight } from './progress-bar.styles'

interface ProgressBarBaseProps {
  /** How far along, from 0 to 1. Values outside are drawn at the nearest end. */
  value: number
  /** 2 or 4 (default) dp. */
  height?: ProgressBarHeight
  /**
   * Makes the bar a progress bar for TalkBack, read as this label and a percentage. Leave it out when
   * text beside the bar says the same; the bar is then hidden from TalkBack.
   */
  accessibilityLabel?: string
  /** The fill gets `${testID}-fill`. */
  testID?: string
  /** Layout only: margins, width, flex. */
  style?: StyleProp<ViewStyle>
}

/**
 * The fill colour. A category's slot fills it in the category's colour, and null in the neutral look's
 * (Other and Uncategorized). Without one it is brand, or
 * danger when `over`: over is for the monthly budget only, as categories have no limit (#100).
 */
type ProgressBarFill = { slot: number | null; over?: never } | { slot?: undefined; over?: boolean }

export type ProgressBarProps = ProgressBarBaseProps & ProgressBarFill

/** A thin bar on gaugeTrack, filled from the start up to `value`. It stretches across its parent. */
export function ProgressBar({
  value,
  height = 4,
  slot,
  over = false,
  accessibilityLabel,
  testID,
  style,
}: ProgressBarProps) {
  const a11y = accessibilityLabel
    ? {
        accessible: true,
        accessibilityRole: 'progressbar' as const,
        accessibilityLabel,
        accessibilityValue: { min: 0, max: 100, now: Math.round(clampProgress(value) * 100) },
      }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const }

  return (
    <View
      {...a11y}
      testID={testID}
      style={[styles.track(height), style]}
    >
      <View
        testID={testID ? `${testID}-fill` : undefined}
        style={styles.fill(value, slot, over)}
      />
    </View>
  )
}
