import { CategoryChip } from '@/components/category-chip/category-chip'
import { Card } from '@/components/ui/card/card'
import { Text } from '@/components/ui/text/text'
import type { StatementColumnRole } from '@/utils/statement/types'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { styles } from './column-role-card.styles'

export const COLUMN_ROLE_LABELS: Record<StatementColumnRole, string> = {
  date: 'Date',
  narration: 'Description',
  debit: 'Debit (money out)',
  credit: 'Credit (money in)',
  amount: 'Amount',
  ref: 'Reference',
}

const ROLE_ORDER: readonly StatementColumnRole[] = ['date', 'narration', 'debit', 'credit', 'amount', 'ref']

interface ColumnRoleCardProps {
  header: string
  /** A few values from the column, as text. */
  samples: string[]
  role: StatementColumnRole | null
  /** Null clears the column's role. */
  onAssign: (role: StatementColumnRole | null) => void
  /** Questions about this column, such as how its dates are written. */
  children?: ReactNode
}

/** One statement column: its header, some values, and what it holds. */
export function ColumnRoleCard({ header, samples, role, onAssign, children }: ColumnRoleCardProps) {
  return (
    <Card style={styles.card}>
      <Text
        variant='pMdBold'
        numberOfLines={1}
      >
        {header}
      </Text>
      <Text
        variant='pSm'
        color='muted'
        numberOfLines={2}
      >
        {samples.length > 0 ? samples.join('  ·  ') : 'No values'}
      </Text>
      <View style={styles.chips}>
        {ROLE_ORDER.map((option) => (
          <CategoryChip
            key={option}
            label={COLUMN_ROLE_LABELS[option]}
            isSelected={role === option}
            onPress={() => onAssign(role === option ? null : option)}
          />
        ))}
      </View>
      {children}
    </Card>
  )
}
