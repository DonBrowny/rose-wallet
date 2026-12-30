import { SOURCES, type SourceKey } from '@/theme/expense-tokens'
import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { SourceMark } from '@/ui/atoms/source-mark/source-mark'
import { Text } from '@/ui/atoms/text/text'
import type { CategoryLook } from '@/utils/category/category-look'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { EXPENSE_ROW_TILE, styles, type ExpenseRowDensity } from './expense-row.styles'

export interface ExpenseRowProps {
  /** Who was paid: "Blue Tokai Coffee". A name too long for its lines ends in an ellipsis. */
  merchant: string
  /** How many lines the merchant's name may take. Defaults to 1, as in a list. 0 is as many as it needs. */
  merchantLines?: number
  /** The amount as the screen shows it, already formatted: "₹2,140". */
  amount: string
  /** The category's look: `expenseCategoryLook(expense)`, or `tokenLook(CATEGORIES[key])` for a default category. */
  look: CategoryLook
  /** Where the expense came from. Every row shows it: it is part of the privacy promise. */
  source: SourceKey
  /** The text after the source icon: the date on Home ("Today · 9:12 AM"), the category in a day group. */
  detail: string
  /** How many lines that text may take. Defaults to 1. */
  detailLines?: number
  onPress?: () => void
  /** regular (Home, the default) or compact (All expenses). */
  density?: ExpenseRowDensity
  /** The hairline under the row. Defaults to true: the screens draw it under the last row too. */
  divider?: boolean
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The tile gets `${testID}-tile`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/**
 * One expense in a list: the category's tile, the merchant, the source with the date (or category),
 * and the amount. TalkBack reads it as one item: "Uber, ₹265, Read from SMS, Today · 8:40 AM".
 */
export function ExpenseRow({
  merchant,
  merchantLines = 1,
  amount,
  look,
  source,
  detail,
  detailLines,
  onPress,
  density = 'regular',
  divider = true,
  showPressed = false,
  testID,
  style,
}: ExpenseRowProps) {
  const sourceLabel = SOURCES[source].label
  // A detail that is the source itself ("Typed in") is read once.
  const label = [merchant, amount, sourceLabel, ...(detail === sourceLabel ? [] : [detail])].join(', ')
  const content = (
    <>
      <CategoryTile
        testID={testID ? `${testID}-tile` : undefined}
        look={look}
        size={EXPENSE_ROW_TILE[density]}
      />
      {/* The row speaks for its text. SourceMark is its own TalkBack item, which would be a second stop. */}
      <View
        importantForAccessibility='no-hide-descendants'
        accessibilityElementsHidden
        style={styles.text}
      >
        <Text
          weight='medium'
          numberOfLines={merchantLines}
        >
          {merchant}
        </Text>
        <SourceMark
          source={source}
          label={detail}
          lines={detailLines}
          style={styles.source(density)}
        />
      </View>
      <Text
        variant='title'
        tabular
        numberOfLines={1}
        style={styles.amount}
      >
        {amount}
      </Text>
    </>
  )

  // A row that does not open anything is not a button, and TalkBack must not call it disabled.
  if (!onPress) {
    return (
      <View
        testID={testID}
        accessible
        accessibilityLabel={label}
        style={[styles.row(density, showPressed, divider), style]}
      >
        {content}
      </View>
    )
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row(density, pressed || showPressed, divider), style]}
    >
      {content}
    </Pressable>
  )
}
