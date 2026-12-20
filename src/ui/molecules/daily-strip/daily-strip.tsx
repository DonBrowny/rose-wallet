import { Divider } from '@/ui/atoms/divider/divider'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { daysLeftLabel } from '@/utils/date/days-left-label'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { View } from 'react-native'
import { styles } from './daily-strip.styles'

export interface DailyStripProps {
  /** What the month can still afford per day, in rupees. */
  safePerDay: number
  daysLeft: number
  /** Spent today, in rupees. */
  today: number
  /** Today's spending is more than the daily amount. */
  overDaily: boolean
  /** The month's budget is spent (25-Home-over). */
  budgetUsedUp?: boolean
}

/** Safe to spend per day, and today's total against it. */
export function DailyStrip({ safePerDay, daysLeft, today, overDaily, budgetUsedUp = false }: DailyStripProps) {
  const todayOverBudget = budgetUsedUp && today > 0

  function todayNote() {
    if (today === 0) return 'nothing yet'
    if (budgetUsedUp) return 'over budget'
    return overDaily ? 'over daily' : 'within daily'
  }

  return (
    <Surface style={styles.strip}>
      <View
        accessible
        style={styles.cell}
      >
        <Text
          variant='label'
          tone='brand'
        >
          Safe to spend / day
        </Text>
        <View style={styles.figures}>
          <Text
            variant='headingMd'
            tone='muted'
            style={budgetUsedUp ? undefined : styles.safe}
          >
            {formatCurrency(Math.round(safePerDay))}
          </Text>
          <Text
            variant='meta'
            tone='subtle'
          >
            {budgetUsedUp ? 'budget used up' : daysLeftLabel(daysLeft)}
          </Text>
        </View>
      </View>
      <Divider orientation='vertical' />
      <View
        accessible
        style={styles.cell}
      >
        <Text
          variant='label'
          tone={todayOverBudget ? 'danger' : 'subtle'}
        >
          Today
        </Text>
        <View style={styles.figures}>
          <Text
            variant='headingMd'
            tone={todayOverBudget ? 'danger' : 'primary'}
          >
            {formatCurrency(Math.round(today))}
          </Text>
          <Text
            variant='meta'
            tone={todayOverBudget ? 'danger' : overDaily ? 'warning' : 'subtle'}
          >
            {todayNote()}
          </Text>
        </View>
      </View>
    </Surface>
  )
}
