import { useEffect, type ReactNode } from 'react'
import { AccessibilityInfo, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native'
import { styles, type SkeletonRadius } from './skeleton-block.styles'

export interface SkeletonBlockProps {
  /** dp or a percentage. Defaults to the full width of the parent. */
  width?: DimensionValue
  /** dp. */
  height: number
  /** Defaults to sm, the corner of a line of text. */
  radius?: SkeletonRadius
  /** Layout only: margins, flex, alignSelf. */
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * A rounded block in the skeleton colour, where text or a card will be once it has loaded. It does
 * not move, so there is nothing to stop for Reduce Motion. TalkBack skips it: put the blocks of a
 * loading screen in a SkeletonGroup, which says once that it is loading.
 */
export function SkeletonBlock({ width = '100%', height, radius = 'sm', style, testID }: SkeletonBlockProps) {
  return (
    <View
      testID={testID}
      accessible={false}
      importantForAccessibility='no-hide-descendants'
      style={[styles.block(width, height, radius), style]}
    />
  )
}

export interface SkeletonGroupProps {
  /** What is loading, read by TalkBack once: "Loading your month". Defaults to "Loading". */
  accessibilityLabel?: string
  children: ReactNode
  /** Layout of the group. */
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * The blocks of a loading screen or card. TalkBack reads it as one busy element with its label, and
 * announces the label once when it appears, not once per block.
 */
export function SkeletonGroup({ accessibilityLabel = 'Loading', children, style, testID }: SkeletonGroupProps) {
  // Announce once, when the loading state appears.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(accessibilityLabel)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per loading state, not per label change
  }, [])

  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: true }}
      style={style}
    >
      {children}
    </View>
  )
}
