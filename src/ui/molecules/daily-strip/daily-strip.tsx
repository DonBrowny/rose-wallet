import { Divider } from '@/ui/atoms/divider/divider'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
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
}

/** Safe to spend per day, and today's total against it. */
export function DailyStrip({ safePerDay, daysLeft, today, overDaily }: DailyStripProps) {
  const todayNote = today === 0 ? 'nothing yet' : overDaily ? 'over daily' : 'within daily'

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
            style={styles.safe}
          >
            {formatCurrency(Math.round(safePerDay))}
          </Text>
          <Text
            variant='meta'
            tone='subtle'
          >
            {`${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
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
          tone='subtle'
        >
          Today
        </Text>
        <View style={styles.figures}>
          <Text variant='headingMd'>{formatCurrency(Math.round(today))}</Text>
          <Text
            variant='meta'
            tone={overDaily ? 'warning' : 'subtle'}
          >
            {todayNote}
          </Text>
        </View>
      </View>
    </Surface>
  )
}
