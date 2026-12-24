import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import type { BannerTone } from '../banner/banner.styles'
import { styles } from './banner-stack.styles'

export interface StackedBanner {
  key: string
  /** The tone of the banner: what shows of it behind another one has its colours. */
  tone: BannerTone
  /** Draws it in front. `moreNotices` is how many are behind it: pass it on, for TalkBack. */
  draw: (moreNotices: number) => ReactNode
}

export interface BannerStackProps {
  /** The most important first: it is the one in front. With none, nothing is drawn. */
  banners: StackedBanner[]
  /** The edges behind get `${testID}-behind-1` (the nearest), `-behind-2`… */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * Several banners in the place of one: the first in full, and the lower edges of the others under it, so the user sees
 * that there are more. They are only to look at. When the first goes, the next one moves up.
 */
export function BannerStack({ banners, testID, style }: BannerStackProps) {
  if (banners.length === 0) return null
  const [front, ...behind] = banners

  return (
    <View
      testID={testID}
      style={[styles.stack(behind.length), style]}
    >
      {behind
        .map(({ key, tone }, index) => (
          <View
            key={key}
            testID={testID ? `${testID}-behind-${index + 1}` : undefined}
            pointerEvents='none'
            // The front banner says how many more there are.
            importantForAccessibility='no-hide-descendants'
            style={styles.behind(index + 1, behind.length, tone)}
          />
        ))
        // The furthest first: what is drawn later lies on top.
        .reverse()}
      {front.draw(behind.length)}
    </View>
  )
}
