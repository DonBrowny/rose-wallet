import { useAfterDelay } from '@/hooks/use-after-delay'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { EXPENSE_ROW_TILE } from '@/ui/molecules/expense-row/expense-row.styles'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './loading-expenses.styles'

export interface LoadingExpensesProps {
  /** ms before they show: a quick load shows nothing. */
  delay: number
  testID?: string
  /** The padding of the list they stand for. */
  style?: StyleProp<ViewStyle>
}

/** A list of expenses while it loads: three skeleton rows under a group's label, once it has taken longer than `delay`. */
export function LoadingExpenses({ delay, testID, style }: LoadingExpensesProps) {
  const shown = useAfterDelay(delay)

  if (!shown) return null
  return (
    <SkeletonGroup
      testID={testID}
      accessibilityLabel='Loading expenses'
      style={style}
    >
      <SkeletonBlock
        width={72}
        height={9}
        style={styles.label}
      />
      {[0, 1, 2].map((row) => (
        <View
          key={row}
          style={styles.row}
        >
          <SkeletonBlock
            width={EXPENSE_ROW_TILE.compact}
            height={EXPENSE_ROW_TILE.compact}
            radius='tile'
          />
          <View style={styles.text}>
            <SkeletonBlock
              width='55%'
              height={11}
            />
            <SkeletonBlock
              width='35%'
              height={9}
            />
          </View>
          <SkeletonBlock
            width={48}
            height={12}
          />
        </View>
      ))}
    </SkeletonGroup>
  )
}
