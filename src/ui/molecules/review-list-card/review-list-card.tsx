import type { MerchantAnswer, MerchantLikeness, ReviewSpend } from '@/types/review-spend'
import { Button } from '@/ui/atoms/button/button'
import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { MerchantQuestion } from '@/ui/molecules/merchant-question/merchant-question'
import { ReviewMessage } from '@/ui/molecules/review-message/review-message'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { spendDetail } from '@/utils/sms/spend-detail'
import { ChevronDown, Sparkles } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { CATEGORY_CHEVRON_SIZE, CATEGORY_ICON_SIZE, styles } from './review-list-card.styles'

export interface ReviewListCardProps {
  spend: ReviewSpend
  now: Date
  /** The whole message shows, not only its first line. Kept outside: a list gives the card to another spend. */
  isMessageOpen: boolean
  onToggleMessage: () => void
  /** The category at the foot: opens the picker. */
  onPressCategory: () => void
  /** The merchant Rose knows that this one looks like, if any. */
  likeness?: MerchantLikeness | null
  onAnswerMerchant: (answer: MerchantAnswer) => void
  onSkip: () => void
  onAdd: () => void
  /**
   * The message gets `${testID}-message`, the category `${testID}-category`, the question about the merchant
   * `${testID}-merchant`, the buttons `${testID}-skip` and `${testID}-add`.
   */
  testID?: string
}

/** A spend to review, as a card of the list (14), with its category, Skip and Add. */
export function ReviewListCard({
  spend,
  now,
  isMessageOpen,
  onToggleMessage,
  onPressCategory,
  likeness,
  onAnswerMerchant,
  onSkip,
  onAdd,
  testID,
}: ReviewListCardProps) {
  const { merchant, category } = spend
  const amount = formatCurrency(spend.amount, !Number.isInteger(spend.amount))
  const part = (name: string) => testID && `${testID}-${name}`

  return (
    <View
      testID={testID}
      style={styles.card}
    >
      <View
        accessible
        style={styles.head}
      >
        <CategoryTile look={category.look} />
        <View style={styles.name}>
          {/* The amount beside the merchant only: a long detail line then wraps under both. */}
          <View style={styles.title}>
            <Text
              variant='title'
              numberOfLines={1}
              style={styles.merchant}
            >
              {merchant}
            </Text>
            <Text
              variant='title'
              tabular
            >
              {amount}
            </Text>
          </View>
          <Text
            variant='meta'
            tone='subtle'
            style={styles.detail}
          >
            {spendDetail(spend, now)}
          </Text>
        </View>
      </View>
      <ReviewMessage
        key={spend.id}
        testID={part('message')}
        message={spend.message}
        isOpen={isMessageOpen}
        onToggle={onToggleMessage}
        style={styles.message}
      />
      {likeness ? (
        <MerchantQuestion
          testID={part('merchant')}
          {...likeness}
          onAnswer={onAnswerMerchant}
          style={styles.question}
        />
      ) : null}
      <View style={styles.foot}>
        <Pressable
          testID={part('category')}
          accessibilityRole='button'
          accessibilityLabel={`Category for ${merchant}, ${category.name}`}
          onPress={onPressCategory}
          style={({ pressed }) => styles.category(pressed)}
        >
          <Icon
            icon={Sparkles}
            color='brandLink'
            size={CATEGORY_ICON_SIZE}
          />
          <Text
            variant='meta'
            tone='muted'
            numberOfLines={1}
            style={styles.categoryName}
          >
            {category.name}
          </Text>
          <Icon
            icon={ChevronDown}
            color='iconSubtle'
            size={CATEGORY_CHEVRON_SIZE}
          />
        </Pressable>
        <Button
          testID={part('skip')}
          label='Skip'
          accessibilityLabel={`Skip ${merchant}, ${amount}`}
          kind='secondary'
          size='sm'
          onPress={onSkip}
        />
        <Button
          testID={part('add')}
          label='Add'
          accessibilityLabel={`Add ${merchant}, ${amount}`}
          size='sm'
          onPress={onAdd}
        />
      </View>
    </View>
  )
}
