import { slotColors } from '@/theme/expense-tokens'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { CategoryLook } from '@/utils/category/category-look'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import {
  CATEGORY_TILE_ICON_SIZE,
  CATEGORY_TILE_LETTER_VARIANT,
  NEUTRAL_ICON_COLOR,
  styles,
  type CategoryTileSize,
} from './category-tile.styles'

export interface CategoryTileProps {
  /**
   * What to draw: `categoryLook(row)` for a category from the database, `tokenLook(CATEGORIES.food)` for
   * one of the design's ten, `UNCATEGORIZED_LOOK` for an expense with no category.
   */
  look: CategoryLook
  /** Width and height in dp. Defaults to 36. */
  size?: CategoryTileSize
  /** Give a label only when no text beside the tile names the category. Otherwise TalkBack skips it. */
  accessibilityLabel?: string
  /** The icon gets `${testID}-icon`, the letter `${testID}-letter`. */
  testID?: string
  /** Layout only: margins, alignSelf. */
  style?: StyleProp<ViewStyle>
}

/**
 * A category in a rounded square: its icon or its first letter on the colour pair of its slot, or,
 * for Other and Uncategorized, an icon on the neutral tile.
 *
 * `<CategoryTile look={categoryLook(category)} />`
 */
export function CategoryTile({ look, size = 36, accessibilityLabel, testID, style }: CategoryTileProps) {
  const label = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessible: false, importantForAccessibility: 'no-hide-descendants' as const }

  return (
    <View
      {...label}
      testID={testID}
      style={[styles.tile(look.kind === 'neutral' ? null : look.slot, size), style]}
    >
      {look.kind === 'letter' ? (
        <Text
          testID={testID ? `${testID}-letter` : undefined}
          variant={CATEGORY_TILE_LETTER_VARIANT[size]}
          weight='semibold'
          align='center'
          style={styles.letter(look.slot)}
        >
          {look.letter}
        </Text>
      ) : (
        <Icon
          testID={testID ? `${testID}-icon` : undefined}
          icon={look.icon}
          size={CATEGORY_TILE_ICON_SIZE[size]}
          color={look.kind === 'neutral' ? NEUTRAL_ICON_COLOR : (theme) => slotColors(theme, look.slot).icon}
        />
      )}
    </View>
  )
}
