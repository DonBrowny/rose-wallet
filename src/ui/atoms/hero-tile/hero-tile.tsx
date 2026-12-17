import { Icon } from '@/ui/atoms/icon/icon'
import type { LucideIcon } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import {
  HERO_TILE_ICON_SIZE,
  heroTileIconColor,
  styles,
  type HeroTileSize,
  type HeroTileTone,
} from './hero-tile.styles'

export interface HeroTileProps {
  icon: LucideIcon
  /** brand (default), neutral, positive or warning. */
  tone?: HeroTileTone
  /** 52 (default) or 56 dp. */
  size?: HeroTileSize
  /** Give a label only when the heading beside the tile does not say it. Otherwise TalkBack skips it. */
  accessibilityLabel?: string
  /** The icon gets `${testID}-icon`. */
  testID?: string
  /** Layout only: margins, alignSelf. */
  style?: StyleProp<ViewStyle>
}

/**
 * The large icon tile at the top of a screen that tells one thing: the onboarding welcome, an empty
 * list, a finished or failed import. A category's icon on expense detail is a 46 dp CategoryTile.
 */
export function HeroTile({ icon, tone = 'brand', size = 52, accessibilityLabel, testID, style }: HeroTileProps) {
  const label = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const }

  return (
    <View
      {...label}
      testID={testID}
      style={[styles.tile(tone, size), style]}
    >
      <Icon
        testID={testID ? `${testID}-icon` : undefined}
        icon={icon}
        size={HERO_TILE_ICON_SIZE}
        color={heroTileIconColor(tone)}
      />
    </View>
  )
}
