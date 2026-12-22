import { Badge } from '@/ui/atoms/badge/badge'
import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import type { CategoryLook } from '@/utils/category/category-look'
import { ChevronRight } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { CATEGORY_MANAGE_ROW_CHEVRON_SIZE, styles } from './category-manage-row.styles'

export interface CategoryManageRowProps {
  /** One line; a long name ends in an ellipsis. */
  name: string
  look: CategoryLook
  /** How many expenses it has, all time. */
  count: number
  /** On the Home strip: a "Home strip" badge. */
  onStrip?: boolean
  /** Opens Edit category. Without it the row cannot be opened and has no chevron (Other). */
  onPress?: () => void
  /** The hairline above the row, between rows of a card. */
  divider?: boolean
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The tile gets `${testID}-tile`, the badge `${testID}-strip`, the chevron `${testID}-chevron`. */
  testID?: string
}

export function expenseCount(count: number): string {
  return `${count.toLocaleString('en-IN')} ${count === 1 ? 'expense' : 'expenses'}`
}

/** A category in Settings › Categories (72): its tile, name and number of expenses, and whether it is on Home. */
export function CategoryManageRow({
  name,
  look,
  count,
  onStrip = false,
  onPress,
  divider = false,
  showPressed = false,
  testID,
}: CategoryManageRowProps) {
  const label = [name, expenseCount(count), onStrip ? 'on the Home strip' : null].filter(Boolean).join(', ')

  return (
    <Pressable
      testID={testID}
      accessible
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => styles.row(pressed || showPressed, divider)}
    >
      <CategoryTile
        look={look}
        testID={testID ? `${testID}-tile` : undefined}
      />
      <View style={styles.text}>
        <Text
          weight='medium'
          numberOfLines={1}
        >
          {name}
        </Text>
        <Text
          variant='meta'
          tone='subtle'
          numberOfLines={1}
          style={styles.subtitle}
        >
          {expenseCount(count)}
        </Text>
      </View>
      {onStrip ? (
        // Badge aligns itself to the start; its own View centres it in the row.
        <View>
          <Badge
            testID={testID ? `${testID}-strip` : undefined}
            label='Home strip'
            tone='selected'
          />
        </View>
      ) : null}
      {onPress ? (
        <Icon
          testID={testID ? `${testID}-chevron` : undefined}
          icon={ChevronRight}
          size={CATEGORY_MANAGE_ROW_CHEVRON_SIZE}
          color='iconSubtle'
        />
      ) : null}
    </Pressable>
  )
}
