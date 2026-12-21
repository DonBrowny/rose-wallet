import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { ProgressBar } from '@/ui/atoms/progress-bar/progress-bar'
import { Text } from '@/ui/atoms/text/text'
import { lookSlot, type CategoryLook } from '@/utils/category/category-look'
import { View } from 'react-native'
import { styles } from './category-row.styles'

export interface CategoryRowProps {
  /** One line; a long name ends in an ellipsis. */
  name: string
  look: CategoryLook
  /** Already formatted: "₹6,340". */
  amount: string
  /** The category's share of the month, already formatted: "17%". */
  share: string
  /** How many expenses the amount is made of. */
  count: number
  /** How long the bar is, 0 to 1: the amount against the largest category's. */
  bar: number
  /** The tile gets `${testID}-tile`, the bar `${testID}-bar`. */
  testID?: string
}

/** A category's month on Categories (07). TalkBack reads it as one item. It opens nothing. */
export function CategoryRow({ name, look, amount, share, count, bar, testID }: CategoryRowProps) {
  const total = count.toLocaleString('en-IN')

  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`${name}, ${amount}, ${share} of this month, ${total} ${count === 1 ? 'expense' : 'expenses'}`}
      style={styles.row}
    >
      <CategoryTile
        testID={testID ? `${testID}-tile` : undefined}
        look={look}
      />
      <View style={styles.text}>
        <View style={styles.line}>
          <Text
            weight='medium'
            numberOfLines={1}
            style={styles.name}
          >
            {name}
          </Text>
          <Text
            weight='medium'
            tabular
          >
            {amount}
          </Text>
        </View>
        <View style={styles.figures}>
          <ProgressBar
            testID={testID ? `${testID}-bar` : undefined}
            value={bar}
            height={2}
            slot={lookSlot(look)}
            style={styles.bar}
          />
          <Text
            variant='meta'
            tone='subtle'
            tabular
            style={styles.share}
          >
            {`${share} · ${total} ${count === 1 ? 'txn' : 'txns'}`}
          </Text>
        </View>
      </View>
    </View>
  )
}
