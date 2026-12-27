import type { Expense } from '@/types/expense'
import type { ReviewSpend } from '@/types/review-spend'
import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { Text } from '@/ui/atoms/text/text'
import { expenseCategoryLook } from '@/utils/category/category-look'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { Pressable, View } from 'react-native'
import { styles } from './scan-added-row.styles'

/** What the row shows of an expense a scan added, or of a spend the user skipped. */
export interface ScanAddedSpend extends Pick<ReviewSpend, 'merchant' | 'amount' | 'date'> {
  category: Pick<ReviewSpend['category'], 'name' | 'look'>
}

export function toScanAddedSpend(expense: Expense): ScanAddedSpend {
  const { merchantName, amount, occurredAt, categoryName } = expense
  return {
    merchant: merchantName,
    amount,
    date: occurredAt,
    category: { name: categoryName, look: expenseCategoryLook(expense) },
  }
}

/** Both lead to the review: from the ledger, and from the skipped spends. */
export type ScanAddedAction = 'move' | 'bring-back'

const ACTIONS: Record<ScanAddedAction, { label: string; spoken: (what: string) => string }> = {
  move: { label: 'Move to review', spoken: (what) => `Move ${what}, to review` },
  'bring-back': { label: 'Bring back', spoken: (what) => `Bring back ${what}` },
}

export interface ScanAddedRowProps {
  spend: ScanAddedSpend
  now: Date
  /** Opens the expense, to check or correct it. Left out when there is none to open. */
  onPress?: () => void
  action: ScanAddedAction
  onAction: () => void
  /** The expense gets `${testID}-open`, the button `${testID}-action`. */
  testID?: string
}

/**
 * An expense a scan added without asking: where Rose filed it, and "Move to review" to decide about it instead. A spend
 * the user skipped is the same row, with "Bring back".
 */
export function ScanAddedRow({ spend, now, onPress, action, onAction, testID }: ScanAddedRowProps) {
  const { merchant, category } = spend
  const amount = formatCurrency(spend.amount, !Number.isInteger(spend.amount))
  const day = formatExpenseDay(spend.date, now, false)
  const { label, spoken } = ACTIONS[action]
  const part = (name: string) => testID && `${testID}-${name}`

  const accessibilityLabel = [merchant, amount, category.name, day].join(', ')
  const what = (
    <>
      <CategoryTile look={category.look} />
      <View style={styles.text}>
        <Text
          weight='medium'
          numberOfLines={2}
        >
          {merchant}
        </Text>
        <Text
          variant='meta'
          tone='subtle'
          style={styles.detail}
        >
          {`${category.name} · ${day}`}
        </Text>
      </View>
    </>
  )

  return (
    <View
      testID={testID}
      style={styles.row}
    >
      {onPress ? (
        <Pressable
          testID={part('open')}
          accessibilityRole='button'
          accessibilityLabel={accessibilityLabel}
          onPress={onPress}
          style={({ pressed }) => styles.expense(pressed)}
        >
          {what}
        </Pressable>
      ) : (
        <View
          accessible
          accessibilityLabel={accessibilityLabel}
          style={styles.expense(false)}
        >
          {what}
        </View>
      )}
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
          testID={part('action')}
          label={label}
          accessibilityLabel={spoken(`${merchant}, ${amount}`)}
          onPress={onAction}
          style={styles.move}
        />
      </View>
    </View>
  )
}
