import { LOADING_DELAY, useAfterDelay } from '@/hooks/use-after-delay'
import { daysLeft, type Budget } from '@/theme/pace'
import type { MonthTotal } from '@/types/expense'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { InfoNote } from '@/ui/molecules/info-note/info-note'
import { MonthRow } from '@/ui/molecules/month-row/month-row'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { MonthChart } from '@/ui/organisms/month-chart/month-chart'
import { CHART_HEIGHT } from '@/ui/organisms/month-chart/month-chart.styles'
import { monthDays } from '@/utils/date/month-days'
import {
  HISTORY_MONTHS,
  monthChangeLabel,
  monthChangeText,
  monthDetailText,
  summarizeHistory,
  type MonthHistory,
} from '@/utils/expense/month-history'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { CircleAlert, History, Lock, RotateCw } from 'lucide-react-native'
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './history-view.styles'

export interface HistoryViewProps {
  now: Date
  /** Today's budget. It stands for every month: the app keeps one, not one per month. */
  budget: Budget
  /** The last six months, oldest first, the current one last. Undefined while they load. */
  totals?: MonthTotal[]
  /** The months could not be loaded. */
  failed?: boolean
  onBack: () => void
  /** `month` is 0-11. */
  onOpenMonth: (year: number, month: number) => void
  onRetry: () => void
  /** Exports every expense as a CSV: the link at the end of the note. No link without it. */
  onExport?: () => void
  /** The export runs: the link reads "Exporting…" and does nothing. */
  isExporting?: boolean
  /** ms before the skeleton shows while the months load; a quick load shows nothing. */
  loadingDelay?: number
}

/** The last six months against the budget (09): their average, a bar each and a row each. */
export function HistoryView({
  now,
  budget,
  totals,
  failed = false,
  onBack,
  onOpenMonth,
  onRetry,
  onExport,
  isExporting = false,
  loadingDelay = LOADING_DELAY,
}: HistoryViewProps) {
  const budgetText = budget ? formatCurrency(Math.round(budget)) : undefined

  /** The privacy note, with the export at its end. */
  function note(text: string, style: StyleProp<ViewStyle>) {
    return (
      <InfoNote
        testID='history-note'
        icon={Lock}
        text={text}
        linkLabel={isExporting ? 'Exporting…' : 'Export as CSV'}
        onLinkPress={onExport}
        linkDisabled={isExporting}
        style={style}
      />
    )
  }

  function body({ months, average }: MonthHistory) {
    const isFirstMonth = months.length === 1
    const heading = isFirstMonth ? 'Spent this month' : 'Average monthly spend'
    const span = isFirstMonth ? 'Average from next month' : `Across the last ${months.length} months`
    const figures = budgetText ? `${span} · budget ${budgetText}` : span

    return (
      <ScrollView
        testID='history-list'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View
          testID='history-average'
          accessible
          accessibilityLabel={`${heading}, ${formatCurrency(average)}, ${figures}`}
        >
          <Text
            variant='label'
            tone='subtle'
          >
            {heading}
          </Text>
          <View style={styles.amount}>
            <Text
              variant='headingSm'
              tone='subtle'
            >
              ₹
            </Text>
            <Text variant='amountLg'>{average.toLocaleString('en-IN')}</Text>
          </View>
          <Text
            variant='caption'
            tone='subtle'
            style={styles.figures}
          >
            {figures}
          </Text>
        </View>
        <MonthChart
          testID='history-chart'
          months={months}
          budget={budget}
          style={styles.chart}
        />
        <View style={styles.rows}>
          <SectionLabel
            title='Month by month'
            style={styles.rowsLabel}
          />
          {months.map((month, index) => (
            <MonthRow
              key={month.title}
              testID={`history-month-${index}`}
              title={month.title}
              change={isFirstMonth ? undefined : monthChangeText(month.change)}
              changeLabel={monthChangeLabel(month.change) ?? undefined}
              increased={month.change !== null && month.change > 0}
              detail={monthDetailText(month, daysLeft(monthDays(now)))}
              total={formatCurrency(month.total)}
              budget={budgetText}
              onPress={() => onOpenMonth(month.year, month.month)}
            />
          ))}
        </View>
        {note(
          months.length === HISTORY_MONTHS
            ? 'Six months of history, held on this phone.'
            : 'Your history is held on this phone.',
          styles.note
        )}
        <ToastRoom />
      </ScrollView>
    )
  }

  function content() {
    if (failed) {
      return (
        <EmptyState
          testID='history-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t load your history. Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      )
    }
    if (!totals) return <LoadingHistory delay={loadingDelay} />

    const history = summarizeHistory(totals, budget)
    if (history.months.length > 0) return body(history)
    // The export has everything, so it stays: older expenses and money in may be there to export.
    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.emptyContent}
      >
        <EmptyState
          testID='history-empty'
          icon={History}
          title='No expenses in the last six months'
          text='Once you spend, each month shows up here, next to your budget.'
          style={styles.state}
        />
        {note('Your history is held on this phone.', styles.emptyNote)}
        <ToastRoom />
      </ScrollView>
    )
  }

  return (
    <View style={styles.container}>
      <AppBar
        title='History'
        onBack={onBack}
      />
      {content()}
    </View>
  )
}

function LoadingHistory({ delay }: { delay: number }) {
  const shown = useAfterDelay(delay)

  if (!shown) return null
  return (
    <SkeletonGroup
      testID='history-loading'
      accessibilityLabel='Loading your history'
      style={styles.content}
    >
      <SkeletonBlock
        width={150}
        height={9}
      />
      <SkeletonBlock
        width={170}
        height={40}
        style={styles.amount}
      />
      <SkeletonBlock
        width={210}
        height={10}
        style={styles.figures}
      />
      <SkeletonBlock
        height={CHART_HEIGHT}
        radius='md'
        style={styles.chart}
      />
      <View style={styles.rows}>
        {[0, 1, 2].map((row) => (
          <View
            key={row}
            style={styles.loadingRow}
          >
            <View style={styles.loadingText}>
              <SkeletonBlock
                width={110}
                height={12}
              />
              <SkeletonBlock
                width={170}
                height={9}
              />
            </View>
            <SkeletonBlock
              width={60}
              height={12}
            />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  )
}
