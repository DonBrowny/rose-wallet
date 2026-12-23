import type { TransactionSource } from '@/db/schema'
import { SOURCES, type SourceKey } from '@/theme/expense-tokens'
import { Icon } from '@/ui/atoms/icon/icon'
import { SourceMark } from '@/ui/atoms/source-mark/source-mark'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { Check } from 'lucide-react-native'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { CHOICE_ICON_SIZE, styles } from './duplicate-card.styles'

export interface DuplicateSide {
  /** The merchant's name, or null when there is none. */
  merchant: string | null
  amount: number
  occurredAt: Date | null
  source: TransactionSource
}

export interface DuplicateCardProps {
  /** The statement row. */
  statement: DuplicateSide
  /** The transaction already in Rose that it probably is. */
  existing: DuplicateSide
  /** The user marked them as different transactions: the row is added as new. */
  different: boolean
  onChange: (different: boolean) => void
  /** The choices get `${testID}-same` and `${testID}-different`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

const MARKED: Record<string, SourceKey> = { sms: 'sms', manual: 'manual', statement: 'statement' }

function Side({ title, side, showSource }: { title: string; side: DuplicateSide; showSource: boolean }) {
  const merchant = side.merchant ?? 'No merchant'
  const date = side.occurredAt ? formatDayMonthYear(side.occurredAt) : 'No date'
  const source = showSource ? MARKED[side.source] : undefined
  return (
    <View
      accessible
      accessibilityLabel={`${title}: ${merchant}, ${formatCurrency(side.amount, true)}, ${date}${source ? `, ${SOURCES[source].label}` : ''}`}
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
        numberOfLines={1}
        style={styles.merchant}
      >
        {merchant}
      </Text>
      <View style={styles.amount}>
        {/* A large amount shrinks to one line on a narrow phone instead of breaking inside the number */}
        <Text
          variant='headingSm'
          tabular
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatCurrency(side.amount, true)}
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
          style={styles.source}
        />
      ) : null}
    </View>
  )
}

function Choice({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string
  selected: boolean
  onPress: () => void
  testID?: string
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='radio'
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={styles.choice(selected)}
    >
      {selected ? (
        <Icon
          icon={Check}
          color='brandOnSelected'
          size={CHOICE_ICON_SIZE}
        />
      ) : null}
      <Text
        variant='caption'
        weight={selected ? 'semibold' : 'medium'}
        style={styles.choiceLabel(selected)}
      >
        {label}
      </Text>
    </Pressable>
  )
}

/**
 * A statement row beside the transaction already in Rose it looks like, and the choice between them: the
 * same transaction (the default) or different, which adds the row as new (35, 36).
 */
export function DuplicateCard({ statement, existing, different, onChange, testID, style }: DuplicateCardProps) {
  return (
    <Surface
      testID={testID}
      style={[styles.card(different), style]}
    >
      <View style={styles.sides}>
        <Side
          title='Statement'
          side={statement}
          showSource={false}
        />
        <View style={styles.rule} />
        <Side
          title='In Rose'
          side={existing}
          showSource
        />
      </View>
      <View
        accessibilityRole='radiogroup'
        accessibilityLabel='Is it the same transaction?'
        style={styles.choices}
      >
        <Choice
          testID={testID ? `${testID}-same` : undefined}
          label='Same transaction'
          selected={!different}
          onPress={() => onChange(false)}
        />
        <Choice
          testID={testID ? `${testID}-different` : undefined}
          label='Different'
          selected={different}
          onPress={() => onChange(true)}
        />
      </View>
    </Surface>
  )
}
