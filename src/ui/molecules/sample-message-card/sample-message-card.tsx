import type { FormatMessage } from '@/types/message-format'
import { Icon } from '@/ui/atoms/icon/icon'
import { MessageToken } from '@/ui/atoms/message-token/message-token'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { messageParts } from '@/utils/message-format/message-parts'
import { CornerDownRight } from 'lucide-react-native'
import { View } from 'react-native'
import { READ_ICON_SIZE, styles } from './sample-message-card.styles'

export interface SampleMessageCardProps {
  message: FormatMessage
  /** The template of its format: where in the message the values are. */
  template: string
  now: Date
  /** The message gets `${testID}-message`. */
  testID?: string
}

/** A message of a format (18), with the values Rose reads from it marked, and named under it. */
export function SampleMessageCard({ message, template, now, testID }: SampleMessageCardProps) {
  const { amount, merchant, date } = message
  const read =
    amount === undefined
      ? 'Rose can’t read this message'
      : [formatCurrency(amount, true), merchant].filter(Boolean).join(' · ')

  return (
    <Surface testID={testID}>
      <MessageToken
        testID={testID ? `${testID}-message` : undefined}
        parts={messageParts(message.body, template)}
        well={false}
        style={styles.message}
      />
      <View
        accessible
        style={styles.read}
      >
        <Icon
          icon={CornerDownRight}
          size={READ_ICON_SIZE}
          color='iconSubtle'
        />
        <Text
          variant='meta'
          tone='muted'
          style={styles.value}
        >
          {read}
        </Text>
        <Text
          variant='meta'
          tone='subtle'
        >
          {formatExpenseDay(date, now, false)}
        </Text>
      </View>
    </Surface>
  )
}
