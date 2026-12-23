import { Button } from '@/ui/atoms/button/button'
import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { daysLeftLabel } from '@/utils/date/days-left-label'
import { Goal } from 'lucide-react-native'
import { View } from 'react-native'
import { PROMPT_ICON_SIZE, styles } from './budget-prompt.styles'

export interface BudgetPromptProps {
  /** The month's name: "August". */
  month: string
  /** Spent so far this month, in rupees. */
  spent: number
  /** How many expenses that is. */
  count: number
  daysLeft: number
  onSetBudget: () => void
  testID?: string
}

/** The top of Home when no budget is set (24-Home-no-budget): what is spent, and a card that asks for a budget. */
export function BudgetPrompt({ month, spent, count, daysLeft, onSetBudget, testID }: BudgetPromptProps) {
  const amount = Math.round(spent).toLocaleString('en-IN')
  const figures = `${count.toLocaleString('en-IN')} ${count === 1 ? 'expense' : 'expenses'} · ${daysLeftLabel(daysLeft)}`

  return (
    <View testID={testID}>
      <View
        accessible
        // One label, so TalkBack does not read the ₹ and the number apart.
        accessibilityLabel={`Spent in ${month}, ₹${amount}, ${figures}`}
        style={styles.month}
      >
        <Text
          variant='label'
          tone='subtle'
        >
          {`Spent in ${month}`}
        </Text>
        <View style={styles.amount}>
          <Text
            variant='headingSm'
            tone='subtle'
          >
            ₹
          </Text>
          <Text variant='amountLg'>{amount}</Text>
        </View>
        <Text
          variant='caption'
          tone='muted'
          style={styles.figures}
        >
          {figures}
        </Text>
      </View>
      <Surface style={styles.card}>
        <View style={styles.prompt}>
          <View style={styles.tile}>
            <Icon
              icon={Goal}
              size={PROMPT_ICON_SIZE}
              color='brandLink'
            />
          </View>
          <View style={styles.promptText}>
            <Text variant='title'>Set a monthly budget</Text>
            <Text
              variant='caption'
              tone='muted'
              paragraph
              style={styles.text}
            >
              See what is safe to spend each day, and get a heads-up before you overspend.
            </Text>
          </View>
        </View>
        <Button
          kind='featured'
          label='Set a budget'
          fullWidth
          onPress={onSetBudget}
          style={styles.action}
        />
      </Surface>
    </View>
  )
}
