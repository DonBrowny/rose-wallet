import { CategoryChip } from '@/components/category-chip/category-chip'
import { Button } from '@/components/ui/button/button'
import { Card } from '@/components/ui/card/card'
import { Text } from '@/components/ui/text/text'
import type { ReviewPair, ReviewSide } from '@/services/statement-import/review-pairs'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { transactionSourceLabel } from '@/utils/expense/transaction-source-label'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { FlatList, View } from 'react-native'
import { styles } from './duplicate-review-list.styles'

interface DuplicateReviewListProps {
  pairs: ReviewPair[]
  /** Positions of the pairs marked as different transactions. */
  separate: number[]
  onChange: (position: number, separate: boolean) => void
  onConfirm: () => void
  /** Transactions changed while importing, and these are the pairs asked about now. */
  changed?: boolean
}

function Side({ title, side }: { title: string; side: ReviewSide }) {
  return (
    <View style={styles.side}>
      <Text
        variant='pSmBold'
        color='muted'
      >
        {title}
      </Text>
      <Text
        variant='pMdBold'
        numberOfLines={1}
      >
        {side.merchant ?? 'No merchant'}
      </Text>
      <Text variant='aMd'>{formatCurrency(side.amount, true)}</Text>
      <Text
        variant='pSm'
        color='muted'
      >
        {side.occurredAt ? formatDayMonthYear(side.occurredAt) : 'No date'}
      </Text>
    </View>
  )
}

/**
 * Statement rows that look like transactions Rose already has. Each is the same
 * transaction unless the user marks it as different; then it is added.
 */
export function DuplicateReviewList({
  pairs,
  separate,
  onChange,
  onConfirm,
  changed = false,
}: DuplicateReviewListProps) {
  const marked = new Set(separate)
  const added = pairs.filter((pair) => marked.has(pair.position)).length

  return (
    <FlatList
      data={pairs}
      keyExtractor={(pair) => `${pair.position}-${pair.existingId}`}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text variant='h4'>Already in Rose?</Text>
          {changed && (
            <Text
              variant='pSm'
              color='warning'
            >
              Transactions changed while importing. Check these again.
            </Text>
          )}
          <Text
            variant='pMd'
            color='muted'
          >
            These statement rows look like transactions Rose already has. Each counts as the same transaction unless you
            mark it as different.
          </Text>
        </View>
      }
      renderItem={({ item: pair }) => {
        const isSeparate = marked.has(pair.position)
        return (
          <Card
            style={styles.card}
            testID={`review-pair-${pair.position}`}
          >
            <View style={styles.sides}>
              <Side
                title='Statement'
                side={pair.statement}
              />
              <Side
                title={transactionSourceLabel(pair.existing.source)}
                side={pair.existing}
              />
            </View>
            <View style={styles.choices}>
              <CategoryChip
                label='Same transaction'
                isSelected={!isSeparate}
                onPress={() => onChange(pair.position, false)}
              />
              <CategoryChip
                label='Different'
                isSelected={isSeparate}
                onPress={() => onChange(pair.position, true)}
              />
            </View>
          </Card>
        )
      }}
      ListFooterComponent={
        <Button
          title={added === 0 ? 'Confirm all and import' : `Import, adding ${added} as new`}
          onPress={onConfirm}
        />
      }
    />
  )
}
