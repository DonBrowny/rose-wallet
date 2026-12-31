import { TOUR_STEPS } from '@/constants/tour'
import { daysLeft, paceState, safePerDay, type Budget } from '@/theme/pace'
import type { Expense } from '@/types/expense'
import { Fab } from '@/ui/atoms/fab/fab'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { Banner } from '@/ui/molecules/banner/banner'
import { BannerStack, type StackedBanner } from '@/ui/molecules/banner-stack/banner-stack'
import { CategoryCard } from '@/ui/molecules/category-card/category-card'
import { DailyStrip } from '@/ui/molecules/daily-strip/daily-strip'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { ExpenseRow } from '@/ui/molecules/expense-row/expense-row'
import { ScanDueBanner } from '@/ui/molecules/scan-due-banner/scan-due-banner'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { SmsAccessBanner } from '@/ui/molecules/sms-access-banner/sms-access-banner'
import { BudgetGauge } from '@/ui/organisms/budget-gauge/budget-gauge'
import { BudgetPrompt } from '@/ui/organisms/budget-prompt/budget-prompt'
import { CoachmarkLayer, type ViewRef } from '@/ui/organisms/coachmark-layer/coachmark-layer'
import {
  GettingStartedCard,
  type GettingStartedCardProps,
} from '@/ui/organisms/getting-started-card/getting-started-card'
import { HomeSkeleton } from '@/ui/organisms/home-skeleton/home-skeleton'
import { WaysInCard } from '@/ui/organisms/ways-in-card/ways-in-card'
import { categoryLook, expenseCategoryLook, type CategoryLookSource } from '@/utils/category/category-look'
import { expenseTitle } from '@/utils/expense/expense-title'
import { daysLeftLabel } from '@/utils/date/days-left-label'
import { formatExpenseDay } from '@/utils/date/format-expense-day'
import { monthDays } from '@/utils/date/month-days'
import type { MonthSummary } from '@/utils/expense/summarize-month'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { CircleAlert, ImageOff, RotateCw } from 'lucide-react-native'
import { useEffect, useRef, type ComponentRef } from 'react'
import { AccessibilityInfo, ScrollView, View } from 'react-native'
import { styles } from './home-view.styles'

export interface HomeViewProps {
  now: Date
  /** With none, Home asks for one instead of drawing the meter. */
  budget: Budget
  /** Undefined while Home loads: a skeleton shows. */
  summary?: MonthSummary
  /** The month could not be read: an error shows in place of everything under the header. */
  failed?: boolean
  /** The home strip categories. */
  categories: (CategoryLookSource & { id: number })[]
  /** The newest expenses, of any month. With none at all, Home shows the ways to add one. */
  recent: Expense[]
  /**
   * Shared payments that weren't saved once the user had left the share sheet. Their banners come before all others.
   * `isRecorded`: the expense is in Rose, and only its screenshot isn't.
   */
  unsavedPayments?: { receipt: string; merchant: string; amount: number; isRecorded?: boolean }[]
  /** Rose has no SMS access. */
  smsOff?: boolean
  /**
   * A scan is due (102): the words of the count from scanAgo() ("5 days ago"), and what its two buttons do. Left out,
   * no banner says so.
   */
  scanDue?: { ago: string; onScan: () => void; onLater: () => void }
  /** The getting-started card, until the user skips or closes it. */
  gettingStarted?: Omit<GettingStartedCardProps, 'testID' | 'style'>
  /** The tour's tip at the add button shows (64). */
  tour?: {
    /** Got it, Skip, Android's Back, or a tap on the add button, which also calls onAdd. */
    onEnd: () => void
  }
  onHistory: () => void
  onSettings: () => void
  onEditBudget: () => void
  onAllCategories: () => void
  onSeeAll: () => void
  onOpenExpense: (id: number) => void
  onAdd: () => void
  onRetry: () => void
  onCloseUnsaved: (receipt: string) => void
  onAllowSms: () => void
  onDismissSms: () => void
  onScanMessages: () => void
  onTypeExpense: () => void
  onImportStatement: () => void
  /** How far a toast at the foot of the screen lifts the add button (useToastInset). */
  fabLift?: number
}

/**
 * Home (04-Home): the month's budget meter, the daily strip, the top categories and recent expenses. Also its
 * states: no expenses yet, no budget, over budget, loading, SMS access off and an error (23 to 28), and the
 * getting-started card with the tour's tip at the add button (62, 64, 65), and a scan that is due (102 to 104). More
 * than one banner make a stack.
 */
export function HomeView({
  now,
  budget,
  summary,
  failed = false,
  categories,
  recent,
  unsavedPayments = [],
  smsOff = false,
  scanDue,
  gettingStarted,
  tour,
  onHistory,
  onSettings,
  onEditBudget,
  onAllCategories,
  onSeeAll,
  onOpenExpense,
  onAdd,
  onRetry,
  onCloseUnsaved,
  onAllowSms,
  onDismissSms,
  onScanMessages,
  onTypeExpense,
  onImportStatement,
  fabLift = 0,
}: HomeViewProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const addRef = useRef<ViewRef>(null)
  const isReady = !failed && summary !== undefined
  const hasCard = gettingStarted !== undefined
  const days = monthDays(now)
  const left = daysLeft(days)
  const month = now.toLocaleDateString('en-US', { month: 'long' })

  // "Show the tour again" comes back to a Home that may be scrolled down, past the card it brings back.
  useEffect(() => {
    if (hasCard) scrollRef.current?.scrollTo({ y: 0, animated: false })
  }, [hasCard])

  // The order of the stack, the front one first. A payment that isn't in Rose comes before all: the user believes it is,
  // and one tap closes it. SMS access, then a scan that is due, come before the budget's, which cannot be closed and
  // would hide them for the rest of the month; the gauge says it too.
  function banners(overBy: string | undefined): StackedBanner[] {
    const stack: StackedBanner[] = unsavedPayments.map(({ receipt, merchant, amount, isRecorded }) => {
      const payment = `${formatCurrency(amount, !Number.isInteger(amount))}${merchant && ` to ${merchant}`}`
      return {
        key: receipt,
        tone: 'danger',
        draw: (moreNotices) => (
          <Banner
            testID='home-unsaved-banner'
            tone='danger'
            icon={ImageOff}
            title={isRecorded ? 'A screenshot wasn’t added' : 'A payment wasn’t saved'}
            // An expense that is in Rose must not be typed in, or shared as a new one, because of this.
            text={
              isRecorded
                ? `${payment} is in Rose without it. Share the screenshot again to add it.`
                : `${payment}. Rose couldn’t save it after you left the screenshot. Share it again to add it.`
            }
            actionLabel='Close'
            moreNotices={moreNotices}
            onPress={() => onCloseUnsaved(receipt)}
          />
        ),
      }
    })
    if (smsOff) {
      stack.push({
        key: 'sms',
        tone: 'info',
        draw: (moreNotices) => (
          <SmsAccessBanner
            testID='home-sms-banner'
            moreNotices={moreNotices}
            onAllow={onAllowSms}
            onDismiss={onDismissSms}
          />
        ),
      })
    }
    // After SMS access, which has to be allowed before a scan can read anything.
    if (scanDue) {
      stack.push({
        key: 'scan-due',
        tone: 'info',
        draw: (moreNotices) => (
          <ScanDueBanner
            testID='home-scan-due'
            ago={scanDue.ago}
            onScan={scanDue.onScan}
            onLater={scanDue.onLater}
            moreNotices={moreNotices}
          />
        ),
      })
    }
    if (overBy) {
      stack.push({
        key: 'over',
        tone: 'danger',
        draw: (moreNotices) => (
          <Banner
            testID='home-over-banner'
            tone='danger'
            icon={CircleAlert}
            title={`${month}’s budget is used up`}
            text={`${overBy} over, with ${daysLeftLabel(left)}`}
            actionLabel='Adjust'
            moreNotices={moreNotices}
            onPress={onEditBudget}
          />
        ),
      })
    }
    return stack
  }

  function body({ total, count, today, categoryTotals }: MonthSummary) {
    const pace = paceState({ spent: total, budget, ...days })
    const isOver = pace === 'over'
    const overBy = formatCurrency(Math.round(total - (budget ?? 0)))
    // Today is judged by what was safe this morning, before today's spending lowered it.
    const safeThisMorning = safePerDay({ spent: total - today, budget, ...days }) ?? 0

    return (
      <View style={styles.body}>
        {pace ? (
          <>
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
              daysLeft={left}
              today={today}
              overDaily={today > safeThisMorning}
              budgetUsedUp={isOver}
            />
          </>
        ) : (
          <BudgetPrompt
            testID='home-budget-prompt'
            month={month}
            spent={total}
            count={count}
            daysLeft={left}
            onSetBudget={onEditBudget}
          />
        )}
        <BannerStack
          testID='home-banners'
          banners={banners(isOver ? overBy : undefined)}
          style={styles.banners}
        />
        {gettingStarted ? (
          <GettingStartedCard
            {...gettingStarted}
            testID='getting-started'
            style={styles.gettingStarted}
          />
        ) : null}
        {recent.length === 0 ? (
          <WaysInCard
            testID='home-ways-in'
            onScanMessages={onScanMessages}
            onTypeExpense={onTypeExpense}
            onImportStatement={onImportStatement}
            style={styles.section}
          />
        ) : null}
        {recent.length > 0 && categories.length > 0 ? (
          <View style={styles.section}>
            <SectionLabel
              testID='home-categories'
              title='Top categories'
              actionLabel='All'
              onAction={onAllCategories}
            />
            <View style={styles.categories}>
              {categories.map((category, index) => {
                const amount = categoryTotals[category.name] ?? 0
                return (
                  <CategoryCard
                    key={category.id}
                    testID={`home-category-${index}`}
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
                  merchant={expenseTitle(expense)}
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
    <View style={styles.screen}>
      <View
        style={styles.container}
        // Behind the tour's tip, TalkBack reads only the tip.
        importantForAccessibility={tour && isReady ? 'no-hide-descendants' : 'auto'}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <AppBar
            form='home'
            month={now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            onHistory={onHistory}
            onSettings={onSettings}
          />
          {failed ? (
            <HomeError onRetry={onRetry} />
          ) : summary ? (
            body(summary)
          ) : (
            <HomeSkeleton
              testID='home-loading'
              style={styles.skeleton}
            />
          )}
        </ScrollView>
        {isReady ? (
          <Fab
            ref={addRef}
            testID='home-add'
            accessibilityLabel='Add an expense'
            onPress={onAdd}
            style={styles.fab(fabLift)}
          />
        ) : null}
      </View>
      {tour && isReady ? (
        <CoachmarkLayer
          testID='home-tour'
          anchor={addRef}
          anchorRadius='fab'
          anchorLabel='Add an expense'
          title='Add an expense'
          text='Tap + to scan your bank messages, or to type one in: cash, a split bill, anything the bank doesn’t message you about.'
          step={2}
          steps={TOUR_STEPS}
          nextLabel='Got it'
          onNext={tour.onEnd}
          onSkip={tour.onEnd}
          onAnchorPress={() => {
            tour.onEnd()
            onAdd()
          }}
        />
      ) : null}
    </View>
  )
}

const ERROR_TITLE = 'Something went wrong'
const ERROR_TEXT =
  'Rose couldn’t load your month. Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.'

/** 28-Home-error, without the error code: the app has none. */
function HomeError({ onRetry }: { onRetry: () => void }) {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${ERROR_TITLE}. ${ERROR_TEXT}`)
  }, [])

  return (
    <EmptyState
      testID='home-error'
      icon={CircleAlert}
      title={ERROR_TITLE}
      text={ERROR_TEXT}
      actionLabel='Try again'
      actionIcon={RotateCw}
      onAction={onRetry}
      style={styles.error}
    />
  )
}
