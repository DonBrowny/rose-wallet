import { slotColors } from '@/theme/expense-tokens'
import { Icon } from '@/ui/atoms/icon/icon'
import type { LucideIcon } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { CATEGORY_TILE_ICON_SIZE, styles, type CategoryTileSize } from './category-tile.styles'

export interface CategoryTileProps {
  /** The category's icon. For a default category, `CATEGORIES[key].icon`. */
  icon: LucideIcon
  /** The category's colour slot, an index into theme.categories. For a default category, `CATEGORIES[key].slot`. */
  slot: number
  /** Width and height in dp. Defaults to 36. */
  size?: CategoryTileSize
  /** Give a label only when no text beside the tile names the category. Otherwise TalkBack skips it. */
  accessibilityLabel?: string
  /** The icon gets `${testID}-icon`. */
  testID?: string
  /** Layout only: margins, alignSelf. */
  style?: StyleProp<ViewStyle>
}

/**
 * A category's icon on its tint: the colour pair of its slot, in a rounded square.
 *
 * `<CategoryTile {...CATEGORIES.food} />` draws a default category.
 */
export function CategoryTile({ icon, slot, size = 36, accessibilityLabel, testID, style }: CategoryTileProps) {
  const label = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const }

  return (
    <View
      {...label}
      testID={testID}
      style={[styles.tile(slot, size), style]}
    >
      <Icon
        testID={testID ? `${testID}-icon` : undefined}
        icon={icon}
        size={CATEGORY_TILE_ICON_SIZE[size]}
        color={(theme) => slotColors(theme, slot).icon}
      />
    </View>
  )
}
