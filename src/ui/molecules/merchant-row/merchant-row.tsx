import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { expenseCount } from '@/ui/molecules/category-manage-row/category-manage-row'
import type { CategoryLook } from '@/utils/category/category-look'
import { ChevronRight } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { MERCHANT_ROW_CHEVRON_SIZE, styles } from './merchant-row.styles'

export interface MerchantRowProps {
  /** Two lines at most: the end of a long name often tells two merchants apart. */
  name: string
  look: CategoryLook
  /** Before the number of expenses: "Food & dining", "3 categories", "Always ask". */
  detail?: string
  /** How many expenses it has, all time. */
  count: number
  onPress: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  testID?: string
}

/** A merchant in Settings › Merchants: its category's tile, its name, and its category and number of expenses. */
export function MerchantRow({ name, look, detail, count, onPress, showPressed = false, testID }: MerchantRowProps) {
  const details = [detail, expenseCount(count)].filter((part) => part !== undefined)

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={[name, ...details].join(', ')}
      onPress={onPress}
      style={({ pressed }) => styles.row(pressed || showPressed)}
    >
      <CategoryTile look={look} />
      <View style={styles.text}>
        <Text
          weight='medium'
          numberOfLines={2}
        >
          {name}
        </Text>
        <Text
          variant='meta'
          tone='subtle'
          style={styles.detail}
        >
          {details.join(' · ')}
        </Text>
      </View>
      <Icon
        icon={ChevronRight}
        size={MERCHANT_ROW_CHEVRON_SIZE}
        color='iconSubtle'
      />
    </Pressable>
  )
}
