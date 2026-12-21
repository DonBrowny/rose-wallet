import type { Budget } from '@/theme/pace'
import { ChartBar } from '@/ui/atoms/chart-bar/chart-bar'
import { Text } from '@/ui/atoms/text/text'
import { HISTORY_MONTHS, type HistoryMonth } from '@/utils/expense/month-history'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { chartScale, styles } from './month-chart.styles'

export interface MonthChartProps {
  /** One to six months, oldest first. */
  months: HistoryMonth[]
  /** Without one there is no line, and no month is over it. */
  budget: Budget
  /** The bars get `${testID}-bar-${index}`, the line `${testID}-line`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

function barState({ current, overBy }: HistoryMonth) {
  if (current) return 'current'
  return overBy !== null && overBy > 0 ? 'over' : 'under'
}

/**
 * History's bars (09): a month each, against the budget line. With fewer than six months the bars keep their width
 * and start at the left. TalkBack skips the chart: the rows below it say the same.
 */
export function MonthChart({ months, budget, testID, style }: MonthChartProps) {
  const { heights, line } = chartScale(
    months.map(({ total }) => total),
    budget
  )
  const missing = Array.from({ length: Math.max(0, HISTORY_MONTHS - months.length) }, (_, index) => index)
  // The label sits over the sixth bar. When that bar reaches it, the legend alone names the line.
  const labelFits = missing.length > 0 || line === null || heights[heights.length - 1] <= line

  return (
    <View
      testID={testID}
      style={style}
    >
      <View
        accessible={false}
        importantForAccessibility='no-hide-descendants'
      >
        <View style={styles.chart}>
          {line !== null ? (
            <View
              testID={testID ? `${testID}-line` : undefined}
              style={styles.line(line)}
            />
          ) : null}
          {line !== null && labelFits ? (
            <View style={styles.lineLabel(line)}>
              <Text
                variant='label'
                tone='subtle'
              >
                Budget
              </Text>
            </View>
          ) : null}
          <View style={styles.bars}>
            {months.map((month, index) => (
              <ChartBar
                key={month.title}
                testID={testID ? `${testID}-bar-${index}` : undefined}
                state={barState(month)}
                height={heights[index]}
                style={styles.column}
              />
            ))}
            {missing.map((index) => (
              <View
                key={index}
                style={styles.column}
              />
            ))}
          </View>
        </View>
        <View style={styles.months}>
          {months.map((month) => (
            <Text
              key={month.title}
              variant='label'
              align='center'
              numberOfLines={1}
              style={styles.month(month.current)}
            >
              {month.label}
            </Text>
          ))}
          {missing.map((index) => (
            <View
              key={index}
              style={styles.column}
            />
          ))}
        </View>
      </View>
      {line !== null ? (
        <View style={styles.legend}>
          <View style={styles.legendLine} />
          <Text
            variant='meta'
            tone='subtle'
            style={styles.legendText}
          >
            Bars past the line went over budget
          </Text>
        </View>
      ) : null}
      {missing.length > 0 ? (
        <Text
          variant='meta'
          tone='subtle'
          style={styles.hint}
        >
          Each new month adds a bar, up to six
        </Text>
      ) : null}
    </View>
  )
}
