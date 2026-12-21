import { LOADING_DELAY, useAfterDelay } from '@/hooks/use-after-delay'
import type { CategoryTotal } from '@/types/expense'
import { ShareBar } from '@/ui/atoms/share-bar/share-bar'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { CategoryRow } from '@/ui/molecules/category-row/category-row'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { expenseCategoryLook, lookSlot } from '@/utils/category/category-look'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { formatWholeShare } from '@/utils/formatter/format-share'
import { ChartPie, CircleAlert, RotateCw } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { styles } from './categories-view.styles'

export interface CategoriesViewProps {
  /** The month's name, for the empty state: "August". */
  month: string
  /** The month's categories, the largest first. Undefined while they load. */
  totals?: CategoryTotal[]
  /** The categories could not be loaded. */
  failed?: boolean
  onBack: () => void
  onRetry: () => void
  /** ms before the skeleton shows while the categories load; a quick load shows nothing. */
  loadingDelay?: number
}

/** Paise show only when there are some, so that the rows add up to the total. */
function money(amount: number): string {
  const rounded = Math.round(amount * 100) / 100
  return formatCurrency(rounded, !Number.isInteger(rounded))
}

/** This month's spending by category (07): the total, how it splits, and a row for each category. */
export function CategoriesView({
  month,
  totals,
  failed = false,
  onBack,
  onRetry,
  loadingDelay = LOADING_DELAY,
}: CategoriesViewProps) {
  function body(categories: CategoryTotal[]) {
    const total = categories.reduce((sum, category) => sum + category.total, 0)
    const across = `across ${categories.length} ${categories.length === 1 ? 'category' : 'categories'}`
    const rows = categories.map((category) => ({ ...category, look: expenseCategoryLook(category) }))

    return (
      <ScrollView
        testID='categories-list'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View
          testID='categories-total'
          accessible
          accessibilityLabel={`${money(total)} ${across}`}
          style={styles.total}
        >
          <Text variant='headingLg'>{money(total)}</Text>
          <Text
            variant='meta'
            tone='subtle'
            style={styles.across}
          >
            {across}
          </Text>
        </View>
        <ShareBar
          testID='categories-split'
          parts={rows.map(({ look, total: value }) => ({ slot: lookSlot(look), value }))}
          style={styles.split}
        />
        <View style={styles.rows}>
          {rows.map((row, index) => (
            <CategoryRow
              key={row.categoryId ?? 'none'}
              testID={`categories-row-${index}`}
              name={row.categoryName}
              look={row.look}
              amount={money(row.total)}
              share={formatWholeShare(row.total, total)}
              count={row.count}
              bar={row.total / rows[0].total}
            />
          ))}
        </View>
      </ScrollView>
    )
  }

  return (
    <View style={styles.container}>
      <AppBar
        title='Categories'
        onBack={onBack}
      />
      {failed ? (
        <EmptyState
          testID='categories-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t load your categories. Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : totals?.length === 0 ? (
        <EmptyState
          testID='categories-empty'
          icon={ChartPie}
          title={`No expenses yet in ${month}`}
          text='Once you spend, this shows how the month splits between your categories.'
          style={styles.state}
        />
      ) : totals ? (
        body(totals)
      ) : (
        <LoadingCategories delay={loadingDelay} />
      )}
    </View>
  )
}

function LoadingCategories({ delay }: { delay: number }) {
  const shown = useAfterDelay(delay)

  if (!shown) return null
  return (
    <SkeletonGroup
      testID='categories-loading'
      accessibilityLabel='Loading categories'
      style={styles.content}
    >
      <SkeletonBlock
        width={150}
        height={28}
      />
      <SkeletonBlock
        height={6}
        style={styles.split}
      />
      <View style={styles.rows}>
        {[0, 1, 2, 3].map((row) => (
          <View
            key={row}
            style={styles.loadingRow}
          >
            <SkeletonBlock
              width={36}
              height={36}
              radius='tile'
            />
            <View style={styles.loadingText}>
              <SkeletonBlock
                width='45%'
                height={11}
              />
              <SkeletonBlock
                width='80%'
                height={9}
              />
            </View>
            <SkeletonBlock
              width={48}
              height={12}
            />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  )
}
