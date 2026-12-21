import type { ReviewSpend } from '@/types/review-spend'
import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { Icon } from '@/ui/atoms/icon/icon'
import { MessageToken } from '@/ui/atoms/message-token/message-token'
import { Text } from '@/ui/atoms/text/text'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { spendDetail } from '@/utils/sms/spend-detail'
import { Pointer } from 'lucide-react-native'
import { View } from 'react-native'
import { HINT_ICON_SIZE, styles } from './review-card.styles'

export interface ReviewCardProps {
  spend: ReviewSpend
  now: Date
  testID?: string
}

/** A spend to review, as a card of the stack (13): the amount, the merchant, when and where from, and the message. */
export function ReviewCard({ spend, now, testID }: ReviewCardProps) {
  return (
    <View
      testID={testID}
      style={styles.card}
    >
      <View style={styles.content}>
        <CategoryTile
          look={spend.category.look}
          size={46}
        />
        <View accessible>
          <Text
            variant='headingXl'
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCurrency(spend.amount, !Number.isInteger(spend.amount))}
          </Text>
          <Text
            variant='title'
            weight='regular'
            numberOfLines={2}
            style={styles.merchant}
          >
            {spend.merchant}
          </Text>
          <Text
            variant='meta'
            tone='subtle'
            style={styles.detail}
          >
            {spendDetail(spend, now)}
          </Text>
        </View>
        <MessageToken parts={[{ text: spend.message }]} />
      </View>
      {/* A TalkBack user has the buttons. */}
      <View
        importantForAccessibility='no-hide-descendants'
        style={styles.hint}
      >
        <Icon
          icon={Pointer}
          color='brandLink'
          size={HINT_ICON_SIZE}
        />
        <Text
          variant='meta'
          tone='subtle'
          style={styles.hintText}
        >
          Swipe right to add, left to skip
        </Text>
      </View>
    </View>
  )
}
