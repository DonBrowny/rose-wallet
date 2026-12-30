import { LOADING_DELAY } from '@/hooks/use-after-delay'
import type { ExpenseWithReceipts } from '@/types/receipt'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { ExpenseRow } from '@/ui/molecules/expense-row/expense-row'
import { GroupHeader } from '@/ui/molecules/group-header/group-header'
import { InfoNote } from '@/ui/molecules/info-note/info-note'
import { LoadingExpenses } from '@/ui/molecules/loading-expenses/loading-expenses'
import { expenseCategoryLook } from '@/utils/category/category-look'
import { formatDayMonthYear } from '@/utils/date/format-day-month-year'
import { expenseTitle } from '@/utils/expense/expense-title'
import { formatCurrency } from '@/utils/formatter/format-currency'
import type { ReceiptMonth } from '@/utils/receipt/group-expenses-by-month'
import { receiptCountLabel } from '@/utils/receipt/receipt-words'
import { FlashList } from '@shopify/flash-list'
import { CircleAlert, Lock, Paperclip, RotateCw } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { styles } from './receipts-view.styles'

export interface ReceiptsViewProps {
  /** The expenses that have a receipt, whatever their age, by month and newest first. Undefined while they load. */
  months?: ReceiptMonth[]
  /** They could not be loaded. */
  failed?: boolean
  onBack: () => void
  onOpenExpense: (id: number) => void
  onRetry: () => void
  /** ms before skeleton rows show while they load; a quick load shows nothing. */
  loadingDelay?: number
}

type Item = { type: 'month'; month: ReceiptMonth } | { type: 'expense'; expense: ExpenseWithReceipts; index: number }

function toItems(months: ReceiptMonth[]): Item[] {
  let index = 0
  return months.flatMap((month) => [
    { type: 'month' as const, month },
    ...month.expenses.map((expense) => ({ type: 'expense' as const, expense, index: index++ })),
  ])
}

function KeptNote() {
  return (
    <InfoNote
      testID='receipts-note'
      icon={Lock}
      text='Receipts are kept encrypted on this phone only. Android’s backup leaves them out, so a new phone won’t have them.'
      style={styles.note}
    />
  )
}

/** Every expense that has a receipt (99, 100). A row opens the expense. */
export function ReceiptsView({
  months,
  failed = false,
  onBack,
  onOpenExpense,
  onRetry,
  loadingDelay = LOADING_DELAY,
}: ReceiptsViewProps) {
  function renderItem({ item }: { item: Item }) {
    if (item.type === 'month') {
      return (
        <GroupHeader
          testID={`receipts-month-${item.month.key}`}
          title={item.month.title}
          style={styles.month}
        />
      )
    }
    const { expense } = item
    return (
      <ExpenseRow
        testID={`receipts-row-${item.index}`}
        density='compact'
        merchant={expenseTitle(expense)}
        amount={formatCurrency(expense.amount, !Number.isInteger(expense.amount))}
        look={expenseCategoryLook(expense)}
        source={expense.source === 'email' ? 'sms' : expense.source}
        detail={`${formatDayMonthYear(expense.occurredAt, false)} · ${receiptCountLabel(expense.receiptCount)}`}
        // With large text and a large amount the count would be cut.
        detailLines={2}
        onPress={() => onOpenExpense(expense.id)}
      />
    )
  }

  return (
    <View style={styles.container}>
      <AppBar
        title='Receipts'
        onBack={onBack}
      />
      {failed ? (
        <EmptyState
          testID='receipts-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t load your receipts. They are safe on this phone. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : months?.length === 0 ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        >
          <EmptyState
            testID='receipts-empty'
            icon={Paperclip}
            title='No receipts yet'
            text='Open an expense and tap Add a receipt to keep it for a warranty, a return or a claim.'
            style={styles.empty}
          />
          <KeptNote />
        </ScrollView>
      ) : months ? (
        <FlashList
          testID='receipts-list'
          data={toItems(months)}
          renderItem={renderItem}
          keyExtractor={(item) => (item.type === 'month' ? `month-${item.month.key}` : `expense-${item.expense.id}`)}
          getItemType={(item) => item.type}
          ListFooterComponent={KeptNote}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <LoadingExpenses
          testID='receipts-loading'
          delay={loadingDelay}
          style={styles.list}
        />
      )}
    </View>
  )
}
