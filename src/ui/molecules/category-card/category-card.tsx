import { slotColors } from '@/theme/expense-tokens'
import { Icon } from '@/ui/atoms/icon/icon'
import { ProgressBar } from '@/ui/atoms/progress-bar/progress-bar'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { CategoryLook } from '@/utils/category/category-look'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { View } from 'react-native'
import { CATEGORY_CARD_ICON_SIZE, styles } from './category-card.styles'

export interface CategoryCardProps {
  name: string
  look: CategoryLook
  /** Spent in this category this month, in rupees. */
  amount: number
  /** The category's share of the month's spending, 0 to 1. */
  share: number
  /** The bar gets `${testID}-bar`. */
  testID?: string
}

/** One of Home's top categories: its icon, what was spent and its share of the month. */
export function CategoryCard({ name, look, amount, share, testID }: CategoryCardProps) {
  const spent = formatCurrency(Math.round(amount))

  return (
    <Surface
      testID={testID}
      accessible
      accessibilityLabel={`${name}, ${spent}, ${Math.round(share * 100)}% of this month`}
      style={styles.card}
    >
      <View style={styles.look}>
        {look.kind === 'letter' ? (
          <Text
            variant='letter'
            weight='semibold'
            style={styles.letter(look.slot)}
          >
            {look.letter}
          </Text>
        ) : (
          <Icon
            icon={look.icon}
            size={CATEGORY_CARD_ICON_SIZE}
            color={(theme) =>
              look.kind === 'neutral' ? theme.categoryNeutral.icon : slotColors(theme, look.slot).icon
            }
          />
        )}
      </View>
      <Text
        weight='medium'
        tabular
        numberOfLines={1}
        // A long amount gets smaller: it is never cut.
        adjustsFontSizeToFit
        style={styles.amount}
      >
        {spent}
      </Text>
      <Text
        variant='meta'
        tone='subtle'
        numberOfLines={1}
        style={styles.name}
      >
        {name}
      </Text>
      <ProgressBar
        testID={testID ? `${testID}-bar` : undefined}
        value={share}
        height={2}
        slot={look.kind === 'neutral' ? undefined : look.slot}
        style={styles.bar}
      />
    </Surface>
  )
}
