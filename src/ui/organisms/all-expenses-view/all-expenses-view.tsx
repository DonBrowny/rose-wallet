import type { Expense } from '@/types/expense'
import { Fab } from '@/ui/atoms/fab/fab'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { ExpenseRow } from '@/ui/molecules/expense-row/expense-row'
import { GroupHeader } from '@/ui/molecules/group-header/group-header'
import { expenseCategoryLook } from '@/utils/category/category-look'
import type { ExpenseDay } from '@/utils/expense/group-expenses-by-day'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { FlashList } from '@shopify/flash-list'
import { CircleAlert, ReceiptText, RotateCw } from 'lucide-react-native'
import { View } from 'react-native'
import { styles } from './all-expenses-view.styles'

export interface AllExpensesViewProps {
  /** "August expenses", "August 2025 expenses". */
  title: string
  /** The month's name, for the empty state: "August". */
  month: string
  /** The month's days, newest first. Undefined while they load. */
  days?: ExpenseDay[]
  /** The expenses could not be loaded. */
  failed?: boolean
  onBack: () => void
  onOpenExpense: (id: number) => void
  onAdd: () => void
  onRetry: () => void
}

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
  days,
  failed = false,
  onBack,
  onOpenExpense,
  onAdd,
  onRetry,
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
        merchant={expense.merchantName}
        amount={money(expense.amount)}
        look={expenseCategoryLook(expense)}
        source={expense.source === 'email' ? 'sms' : expense.source}
        detail={expense.categoryName}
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
          title={`No expenses in ${month}`}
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
      ) : null}
      <Fab
        testID='expenses-add'
        accessibilityLabel='Add expense'
        onPress={onAdd}
        style={styles.fab}
      />
    </View>
  )
}
