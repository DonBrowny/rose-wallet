import type { TransactionSource } from '@/db/schema'
import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { DuplicateSides, type ComparedSide } from '@/ui/molecules/duplicate-sides/duplicate-sides'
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

function toSide(title: string, { merchant, amount, occurredAt }: DuplicateSide): ComparedSide {
  return {
    title,
    merchant,
    amount: formatCurrency(amount, true),
    date: occurredAt ? formatDayMonthYear(occurredAt) : 'No date',
  }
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
      <DuplicateSides
        sides={[toSide('Statement', statement), { ...toSide('In Rose', existing), source: existing.source }]}
      />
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
