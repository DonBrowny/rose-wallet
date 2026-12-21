import { SOURCES } from '@/theme/expense-tokens'
import type { Expense } from '@/types/expense'
import { Fab } from '@/ui/atoms/fab/fab'
import { SkeletonBlock, SkeletonGroup } from '@/ui/atoms/skeleton-block/skeleton-block'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { ExpenseRow } from '@/ui/molecules/expense-row/expense-row'
import { EXPENSE_ROW_TILE } from '@/ui/molecules/expense-row/expense-row.styles'
import { GroupHeader } from '@/ui/molecules/group-header/group-header'
import { expenseCategoryLook } from '@/utils/category/category-look'
import { expenseTitle, isTitledByCategory } from '@/utils/expense/expense-title'
import type { ExpenseDay } from '@/utils/expense/group-expenses-by-day'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { FlashList } from '@shopify/flash-list'
import { CircleAlert, ReceiptText, RotateCw } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { styles } from './all-expenses-view.styles'

export interface AllExpensesViewProps {
  /** "August expenses", "August 2025 expenses". */
  title: string
  /** The month's name, for the empty state: "August". */
  month: string
  /** The month is this month: its empty state says "yet". */
  current?: boolean
  /** The month's days, newest first. Undefined while they load. */
  days?: ExpenseDay[]
  /** The expenses could not be loaded. */
  failed?: boolean
  onBack: () => void
  onOpenExpense: (id: number) => void
  onAdd: () => void
  onRetry: () => void
  /** How far a toast at the foot of the screen lifts the add button (useToastInset). */
  fabLift?: number
  /** ms before skeleton rows show while the days load; a quick load shows nothing. */
  loadingDelay?: number
}

/** How long the list shows nothing while it loads, before skeleton rows (design answer on #107). */
export const LOADING_DELAY = 300

type Item = { type: 'day'; day: ExpenseDay } | { type: 'expense'; expense: Expense; index: number }

function money(amount: number): string {
  return formatCurrency(amount, !Number.isInteger(amount))
}

function toItems(days: ExpenseDay[]): Item[] {
  let index = 0
  return days.flatMap((day) => [
    { type: 'day' as const, day },
    ...day.expenses.map((expense) => ({ type: 'expense' as const, expense, index: index++ })),
  ])
}

/** A month's expenses by day, with each day's total (08). A row opens the expense; + adds one. */
export function AllExpensesView({
  title,
  month,
  current = false,
  days,
  failed = false,
  onBack,
  onOpenExpense,
  onAdd,
  onRetry,
  fabLift = 0,
  loadingDelay = LOADING_DELAY,
}: AllExpensesViewProps) {
  function renderItem({ item }: { item: Item }) {
    if (item.type === 'day') {
      return (
        <GroupHeader
          testID={`expenses-day-${item.day.key}`}
          title={item.day.title}
          total={money(item.day.total)}
          style={styles.header}
        />
      )
    }
    const { expense } = item
    return (
      <ExpenseRow
        testID={`expenses-row-${item.index}`}
        density='compact'
        merchant={expenseTitle(expense)}
        amount={money(expense.amount)}
        look={expenseCategoryLook(expense)}
        source={expense.source === 'email' ? 'sms' : expense.source}
        detail={isTitledByCategory(expense) ? SOURCES.manual.label : expense.categoryName}
        onPress={() => onOpenExpense(expense.id)}
      />
    )
  }

  return (
    <View style={styles.container}>
      <AppBar
        title={title}
        onBack={onBack}
      />
      {failed ? (
        <EmptyState
          testID='expenses-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t load these expenses. They are safe on this phone. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : days?.length === 0 ? (
        <EmptyState
          testID='expenses-empty'
          icon={ReceiptText}
          title={current ? `No expenses yet in ${month}` : `No expenses in ${month}`}
          text='Expenses from your messages, statements and the ones you type in show up here.'
          style={styles.state}
        />
      ) : days ? (
        <FlashList
          testID='expenses-list'
          data={toItems(days)}
          renderItem={renderItem}
          keyExtractor={(item) => (item.type === 'day' ? `day-${item.day.key}` : `expense-${item.expense.id}`)}
          getItemType={(item) => item.type}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <LoadingRows delay={loadingDelay} />
      )}
      <Fab
        testID='expenses-add'
        accessibilityLabel='Add expense'
        onPress={onAdd}
        style={styles.fab(fabLift)}
      />
    </View>
  )
}

/** Three skeleton rows, shown once the list has taken longer than `delay` to load. */
function LoadingRows({ delay }: { delay: number }) {
  const [shown, setShown] = useState(delay <= 0)

  useEffect(() => {
    if (shown) return
    const timer = setTimeout(() => setShown(true), delay)
    return () => clearTimeout(timer)
  }, [delay, shown])

  if (!shown) return null
  return (
    <SkeletonGroup
      testID='expenses-loading'
      accessibilityLabel='Loading expenses'
      style={styles.list}
    >
      <SkeletonBlock
        width={72}
        height={9}
        style={styles.loadingLabel}
      />
      {[0, 1, 2].map((row) => (
        <View
          key={row}
          style={styles.loadingRow}
        >
          <SkeletonBlock
            width={EXPENSE_ROW_TILE.compact}
            height={EXPENSE_ROW_TILE.compact}
            radius='tile'
          />
          <View style={styles.loadingText}>
            <SkeletonBlock
              width='55%'
              height={11}
            />
            <SkeletonBlock
              width='35%'
              height={9}
            />
          </View>
          <SkeletonBlock
            width={48}
            height={12}
          />
        </View>
      ))}
    </SkeletonGroup>
  )
}
