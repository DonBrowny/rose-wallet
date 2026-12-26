import type { Expense } from '@/types/expense'
import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { Text } from '@/ui/atoms/text/text'
import { expenseCategoryLook } from '@/utils/category/category-look'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { Pressable, View } from 'react-native'
import { styles } from './scan-added-row.styles'

export interface ScanAddedRowProps {
  expense: Expense
  now: Date
  /** Opens the expense, to check or correct it. */
  onPress: () => void
  onMoveToReview: () => void
  /** The expense gets `${testID}-open`, the button `${testID}-move`. */
  testID?: string
}

/** An expense a scan added without asking: where Rose filed it, and "Move to review" to decide about it instead. */
export function ScanAddedRow({ expense, now, onPress, onMoveToReview, testID }: ScanAddedRowProps) {
  const { merchantName, categoryName, occurredAt } = expense
  const amount = formatCurrency(expense.amount, !Number.isInteger(expense.amount))
  const day = formatExpenseDay(occurredAt, now, false)
  const part = (name: string) => testID && `${testID}-${name}`

  return (
    <View
      testID={testID}
      style={styles.row}
    >
      <Pressable
        testID={part('open')}
        accessibilityRole='button'
        accessibilityLabel={[merchantName, amount, categoryName, day].join(', ')}
        onPress={onPress}
        style={({ pressed }) => styles.expense(pressed)}
      >
        <CategoryTile look={expenseCategoryLook(expense)} />
        <View style={styles.text}>
          <Text
            weight='medium'
            numberOfLines={2}
          >
            {merchantName}
          </Text>
          <Text
            variant='meta'
            tone='subtle'
            style={styles.detail}
          >
            {`${categoryName} · ${day}`}
          </Text>
        </View>
      </Pressable>
      <View style={styles.end}>
        {/* The expense beside it says the amount. */}
        <View
          importantForAccessibility='no-hide-descendants'
          accessibilityElementsHidden
        >
          <Text
            variant='title'
            tabular
          >
            {amount}
          </Text>
        </View>
        <TextButton
          testID={part('move')}
          label='Move to review'
          accessibilityLabel={`Move ${merchantName}, ${amount}, to review`}
          onPress={onMoveToReview}
          style={styles.move}
        />
      </View>
    </View>
  )
}
