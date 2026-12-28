import type { TransactionSource } from '@/db/schema'
import { SOURCES, type SourceKey } from '@/theme/expense-tokens'
import { SourceMark } from '@/ui/atoms/source-mark/source-mark'
import { Text } from '@/ui/atoms/text/text'
import { View } from 'react-native'
import { styles } from './duplicate-sides.styles'

export interface ComparedSide {
  /** Where it is: "Statement", "This SMS", "In Rose". */
  title: string
  /** The merchant's name, or null when there is none. */
  merchant: string | null
  /** Already formatted. */
  amount: string
  date: string
  /** Shows where it came from. */
  source?: TransactionSource
}

export interface DuplicateSidesProps {
  /** The new one, then the one already in Rose. */
  sides: [ComparedSide, ComparedSide]
  /** How many lines a merchant's name may take. Defaults to 1. 0 is as many as it needs. */
  merchantLines?: number
}

const MARKED: Record<string, SourceKey> = {
  sms: 'sms',
  manual: 'manual',
  statement: 'statement',
  screenshot: 'screenshot',
}

/** Two transactions side by side that may be one: a statement row or an SMS, and the one in Rose (35, 36). */
export function DuplicateSides({ sides: [left, right], merchantLines = 1 }: DuplicateSidesProps) {
  return (
    <View style={styles.sides}>
      <Side
        {...left}
        merchantLines={merchantLines}
      />
      <View style={styles.rule} />
      <Side
        {...right}
        merchantLines={merchantLines}
      />
    </View>
  )
}

function Side({
  title,
  merchant,
  amount,
  date,
  source: from,
  merchantLines,
}: ComparedSide & { merchantLines: number }) {
  const name = merchant ?? 'No merchant'
  const source = from && MARKED[from]
  return (
    <View
      accessible
      accessibilityLabel={`${title}: ${name}, ${amount}, ${date}${source ? `, ${SOURCES[source].label}` : ''}`}
      style={styles.side}
    >
      <Text
        variant='label'
        tone='subtle'
      >
        {title}
      </Text>
      <Text
        weight='medium'
        numberOfLines={merchantLines}
        style={styles.merchant}
      >
        {name}
      </Text>
      <View style={styles.amount}>
        {/* A large amount shrinks to one line on a narrow phone instead of breaking inside the number */}
        <Text
          variant='headingSm'
          tabular
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {amount}
        </Text>
      </View>
      <Text
        variant='meta'
        tone='subtle'
        style={styles.date}
      >
        {date}
      </Text>
      {source ? (
        <SourceMark
          source={source}
          // Half a narrow phone, with large text, is less than "Read from statement" needs.
          lines={2}
          style={styles.source}
        />
      ) : null}
    </View>
  )
}
