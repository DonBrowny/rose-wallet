import type { MoreSpendsOffer } from '@/types/review-spend'
import { Button } from '@/ui/atoms/button/button'
import { Text } from '@/ui/atoms/text/text'
import type { ActionPairButton } from '@/ui/molecules/action-pair/action-pair'
import { CategoryHeading } from '@/ui/molecules/category-heading/category-heading'
import { formatClock } from '@/utils/date/format-clock'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { formatCount, moreSpendsSpoken, moreSpendsSummary, moreSpendsTitle } from '@/utils/expense/more-spends-text'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { View } from 'react-native'
import { styles } from './more-spends-card.styles'

/** The buttons of the offer: under the stack, or in the card of the list. */
export function moreSpendsActions(
  offer: MoreSpendsOffer,
  onOneByOne: () => void,
  onAddAll: () => void
): { primary: ActionPairButton; secondary: ActionPairButton } {
  const count = formatCount(offer.count)
  return {
    secondary: {
      testID: 'review-more-one-by-one',
      label: 'One by one',
      accessibilityLabel: `One by one, ${offer.merchant}`,
      onPress: onOneByOne,
    },
    primary: {
      testID: 'review-more-add',
      label: `Add ${count}`,
      accessibilityLabel: `Add ${count} from ${offer.merchant}`,
      onPress: onAddAll,
    },
  }
}

export interface MoreSpendsCardProps {
  offer: MoreSpendsOffer
  now: Date
  /** In the list, the card has its own buttons. On the stack they are where Skip and Add are. */
  actions?: ReturnType<typeof moreSpendsActions>
  /** The category's name gets `${testID}-category-name`. */
  testID?: string
}

/** Offers to add the waiting spends that are like the one the user just added: "9 more from Swiggy". */
export function MoreSpendsCard({ offer, now, actions, testID }: MoreSpendsCardProps) {
  const place = actions ? 'list' : 'stack'
  const others = offer.count - offer.latest.length

  return (
    <View
      testID={testID}
      style={styles.card(place)}
    >
      <View style={styles.content(place)}>
        <View
          accessible
          accessibilityLabel={moreSpendsSpoken(offer)}
          style={styles.what(place)}
        >
          <CategoryHeading
            testID={testID && `${testID}-category`}
            category={offer.category}
            size={place === 'stack' ? 46 : 36}
          />
          <View>
            <Text variant='headingMd'>{moreSpendsTitle(offer)}</Text>
            <Text
              variant='caption'
              tone='muted'
              tabular
              style={styles.summary}
            >
              {moreSpendsSummary(offer)}
            </Text>
          </View>
        </View>
        <View style={styles.rows}>
          {offer.latest.map(({ id, date, amount }) => (
            <View
              key={id}
              accessible
              style={styles.row}
            >
              <Text
                variant='caption'
                tone='muted'
                style={styles.when}
              >
                {`${formatExpenseDay(date, now, false)}, ${formatClock(date)}`}
              </Text>
              <Text
                variant='caption'
                weight='medium'
                tabular
              >
                {formatCurrency(amount, !Number.isInteger(amount))}
              </Text>
            </View>
          ))}
          {others > 0 ? (
            <Text
              variant='caption'
              tone='subtle'
            >
              {`and ${formatCount(others)} more`}
            </Text>
          ) : null}
        </View>
      </View>
      {actions ? (
        <View style={styles.actions}>
          <Button
            {...actions.secondary}
            kind='secondary'
            size='sm'
          />
          <Button
            {...actions.primary}
            size='sm'
          />
        </View>
      ) : null}
    </View>
  )
}
