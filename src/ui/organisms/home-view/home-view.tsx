import { daysLeft, safePerDay } from '@/theme/pace'
import type { Expense } from '@/types/expense'
import { Fab } from '@/ui/atoms/fab/fab'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { CategoryCard } from '@/ui/molecules/category-card/category-card'
import { DailyStrip } from '@/ui/molecules/daily-strip/daily-strip'
import { ExpenseRow } from '@/ui/molecules/expense-row/expense-row'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { BudgetGauge } from '@/ui/organisms/budget-gauge/budget-gauge'
import { categoryLook, expenseCategoryLook, type CategoryLookSource } from '@/utils/category/category-look'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { monthDays } from '@/utils/date/month-days'
import type { MonthSummary } from '@/utils/expense/summarize-month'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { ScrollView, View } from 'react-native'
import { styles } from './home-view.styles'

export interface HomeViewProps {
  now: Date
  budget: number
  /** Until it has loaded, only the header and the add button show. */
  summary?: MonthSummary
  /** The home strip categories. */
  categories: (CategoryLookSource & { id: number })[]
  /** The newest expenses. */
  recent: Expense[]
  onHistory: () => void
  onSettings: () => void
  onEditBudget: () => void
  onAllCategories: () => void
  onSeeAll: () => void
  onOpenExpense: (id: number) => void
  onAdd: () => void
}

/** Home (04-Home): the month's budget meter, the daily strip, the top categories and recent expenses. */
export function HomeView({
  now,
  budget,
  summary,
  categories,
  recent,
  onHistory,
  onSettings,
  onEditBudget,
  onAllCategories,
  onSeeAll,
  onOpenExpense,
  onAdd,
}: HomeViewProps) {
  const days = monthDays(now)

  function body({ total, count, today, categoryTotals }: MonthSummary) {
    // Today is judged by what was safe this morning, before today's spending lowered it.
    const safeThisMorning = safePerDay({ spent: total - today, budget, ...days }) ?? 0

    return (
      <View style={styles.body}>
        <BudgetGauge
          testID='home-gauge'
          spent={total}
          budget={budget}
          {...days}
          onEditBudget={onEditBudget}
          style={styles.gauge}
        />
        <DailyStrip
          safePerDay={safePerDay({ spent: total, budget, ...days }) ?? 0}
          daysLeft={daysLeft(days)}
          today={today}
          overDaily={today > safeThisMorning}
        />
        {categories.length > 0 ? (
          <View style={styles.section}>
            <SectionLabel
              testID='home-categories'
              title='Top categories'
              actionLabel='All'
              onAction={onAllCategories}
            />
            <View style={styles.categories}>
              {categories.map((category) => {
                const amount = categoryTotals[category.name] ?? 0
                return (
                  <CategoryCard
                    key={category.id}
                    name={category.name}
                    look={categoryLook(category)}
                    amount={amount}
                    share={total > 0 ? amount / total : 0}
                  />
                )
              })}
            </View>
          </View>
        ) : null}
        {recent.length > 0 ? (
          <View style={styles.section}>
            <SectionLabel
              testID='home-recent'
              title='Recent'
              actionLabel={`See all ${count}`}
              onAction={onSeeAll}
            />
            <View style={styles.recent}>
              {recent.map((expense, index) => (
                <ExpenseRow
                  key={expense.id}
                  testID={`home-expense-${index}`}
                  merchant={expense.merchantName}
                  amount={formatCurrency(expense.amount, !Number.isInteger(expense.amount))}
                  look={expenseCategoryLook(expense)}
                  source={expense.source === 'email' ? 'sms' : expense.source}
                  // Statements have dates but no times.
                  detail={formatExpenseDay(expense.occurredAt, now, expense.source !== 'statement')}
                  onPress={() => onOpenExpense(expense.id)}
                />
              ))}
            </View>
          </View>
        ) : null}
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <AppBar
          form='home'
          month={now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          onHistory={onHistory}
          onSettings={onSettings}
        />
        {summary ? body(summary) : null}
      </ScrollView>
      <Fab
        testID='home-add'
        accessibilityLabel='Add an expense'
        onPress={onAdd}
        style={styles.fab}
      />
    </View>
  )
}
