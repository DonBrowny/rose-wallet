import type { Expense } from '@/types/expense'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { HomeView } from './home-view'

const noop = () => {}

const CATEGORIES = [
  { id: 1, name: 'Food & dining', icon: 'utensils', colorSlot: 0 },
  { id: 2, name: 'Transport', icon: 'car', colorSlot: 2 },
  { id: 3, name: 'Groceries', icon: 'shopping-cart', colorSlot: 1 },
  { id: 4, name: 'Bills', icon: 'receipt', colorSlot: 3 },
]

function expense(
  id: number,
  merchantName: string,
  amount: number,
  category: (typeof CATEGORIES)[number] | null,
  source: Expense['source'],
  occurredAt: Date
): Expense {
  return {
    id,
    merchantName,
    amount,
    source,
    occurredAt,
    categoryName: category?.name ?? 'Uncategorized',
    categoryIcon: category?.icon ?? null,
    categoryColorSlot: category?.colorSlot ?? null,
  }
}

const [food, transport, groceries, bills] = CATEGORIES

// The expenses of 04-Home.
const RECENT = [
  expense(1, 'Blue Tokai Coffee', 480, food, 'sms', new Date(2026, 7, 18, 9, 12)),
  expense(2, 'Uber', 265, transport, 'sms', new Date(2026, 7, 18, 8, 40)),
  expense(3, 'BigBasket', 2140, groceries, 'statement', new Date(2026, 7, 17, 12)),
  expense(4, 'Chai with Anjali', 120, food, 'manual', new Date(2026, 7, 17, 17)),
  expense(5, 'Airtel broadband', 1199, bills, 'sms', new Date(2026, 7, 15, 10)),
]

const CATEGORY_TOTALS = { 'Food & dining': 4400, Transport: 5165, Groceries: 6340, Bills: 5499 }

const meta = {
  title: 'Organisms/HomeView',
  component: HomeView,
  args: {
    now: new Date(2026, 7, 18, 9, 30),
    budget: 60000,
    summary: { total: 38420, count: 34, today: 745, categoryTotals: CATEGORY_TOTALS },
    categories: CATEGORIES,
    recent: RECENT,
    onHistory: noop,
    onSettings: noop,
    onEditBudget: noop,
    onAllCategories: noop,
    onSeeAll: noop,
    onOpenExpense: noop,
    onAdd: noop,
    onRetry: noop,
    onCloseUnsaved: noop,
    onAllowSms: noop,
    onDismissSms: noop,
    onScanMessages: noop,
    onTypeExpense: noop,
    onImportStatement: noop,
  },
  parameters: { controls: { include: ['budget'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='home-view-frame'
        style={{ height: 700 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof HomeView>

export default meta

type Story = StoryObj<typeof meta>

/** 04-Home. */
export const Playground: Story = {}

/** The months of 21-Hero-states. */
export const UnderPace: Story = {
  args: { summary: { total: 28900, count: 21, today: 310, categoryTotals: CATEGORY_TOTALS } },
}

export const OnPace: Story = {
  args: { summary: { total: 34900, count: 28, today: 1520, categoryTotals: CATEGORY_TOTALS } },
}

export const AheadOfPace: Story = {
  args: { summary: { total: 42800, count: 37, today: 2240, categoryTotals: CATEGORY_TOTALS } },
}

/** Day 1 with nothing spent: Recent still shows last month's expenses. */
export const FreshMonth: Story = {
  args: { now: new Date(2026, 8, 1, 9, 30), summary: { total: 0, count: 0, today: 0, categoryTotals: {} } },
}

export const LastDay: Story = {
  args: {
    now: new Date(2026, 7, 31, 20),
    summary: { total: 59500, count: 52, today: 1500, categoryTotals: CATEGORY_TOTALS },
  },
}

/** 25-Home-over. */
export const OverBudget: Story = {
  args: { summary: { total: 64300, count: 61, today: 745, categoryTotals: CATEGORY_TOTALS } },
}

/** Over budget with SMS access off: the edge of the budget's banner shows behind the one about SMS access. */
export const OverBudgetSmsOff: Story = { args: { ...OverBudget.args, smsOff: true } }

const UNSAVED = [{ receipt: 'a', merchant: 'Book Nook', amount: 640.5 }]

/** A shared payment that wasn't saved after the user had left the share sheet. */
export const PaymentNotSaved: Story = { args: { unsavedPayments: UNSAVED } }

/** The expense is in Rose, and only its screenshot could not be put with it. */
export const ScreenshotNotAdded: Story = {
  args: { unsavedPayments: [{ receipt: 'c', merchant: 'Book Nook', amount: 480, isRecorded: true }] },
}

/** It comes before all other banners, each payment with one of its own. */
export const PaymentsNotSavedOverBudgetSmsOff: Story = {
  args: {
    ...OverBudgetSmsOff.args,
    unsavedPayments: [{ receipt: 'b', merchant: 'Meenakshi Sundaram Tiffin and Catering', amount: 1375 }, ...UNSAVED],
  },
}

const SCAN_DUE = { ago: '5 days ago', onScan: noop, onLater: noop }

/** 102: the last scan was 5 days ago. */
export const ScanDue: Story = {
  args: { scanDue: SCAN_DUE, summary: { total: 12480, count: 12, today: 180, categoryTotals: CATEGORY_TOTALS } },
}

/** 103: with the budget used up, whose edge shows behind it. */
export const ScanDueOverBudget: Story = { args: { ...OverBudget.args, scanDue: SCAN_DUE } }

/** Behind a payment that wasn't saved, and before the budget's. */
export const ScanDueBehindPayment: Story = { args: { ...OverBudget.args, unsavedPayments: UNSAVED, scanDue: SCAN_DUE } }

const NO_EXPENSES = { summary: { total: 0, count: 0, today: 0, categoryTotals: {} }, recent: [] }

/** 23-Home-empty: no expenses in any month. */
export const NoExpenses: Story = { args: { ...NO_EXPENSES, now: new Date(2026, 8, 1, 9, 30) } }

/** 24-Home-no-budget. */
export const NoBudget: Story = { args: { budget: undefined } }

/** A new user who set no budget. */
export const NoBudgetNoExpenses: Story = { args: { ...NO_EXPENSES, budget: undefined } }

/** 27-Home-sms-off. */
export const SmsOff: Story = {
  args: {
    smsOff: true,
    summary: { total: 12480, count: 12, today: 180, categoryTotals: CATEGORY_TOTALS },
    recent: RECENT.filter(({ source }) => source !== 'sms'),
  },
}

const TASKS = { onStartFormats: noop, onStartExpenses: noop, onSkip: noop, onClose: noop }

/** 62-Home-getting-started: one task done, one under way. */
export const GettingStarted: Story = {
  args: {
    gettingStarted: { ...TASKS, formatsReviewed: 1, expensesAdded: 2 },
    summary: { total: 12480, count: 12, today: 180, categoryTotals: CATEGORY_TOTALS },
  },
}

/** The first Home of a new user who allowed SMS access: the card, and the ways to add an expense. */
export const GettingStartedNewUser: Story = {
  args: { ...NoExpenses.args, gettingStarted: { ...TASKS, formatsReviewed: 0, expensesAdded: 0 } },
}

/** With no budget and SMS access off: the banner stays above the card. */
export const GettingStartedNoBudgetSmsOff: Story = {
  args: { ...GettingStartedNewUser.args, budget: undefined, smsOff: true },
}

/** 65-Home-getting-started-done. */
export const GettingStartedDone: Story = {
  args: { ...GettingStarted.args, gettingStarted: { ...TASKS, formatsReviewed: 2, expensesAdded: 2 } },
}

/** 64-Tour-add: the tip at the add button. */
export const TourAdd: Story = { args: { ...GettingStarted.args, tour: { onEnd: noop } } }

const narrow: Story['decorators'] = [
  (Story) => (
    <View style={{ flex: 1, width: 360 }}>
      <Story />
    </View>
  ),
]

/** 360 dp wide. */
export const GettingStartedNarrow: Story = { args: GettingStarted.args, decorators: narrow }

export const TourAddNarrow: Story = { args: TourAdd.args, decorators: narrow }

export const OverBudgetSmsOffNarrow: Story = { args: OverBudgetSmsOff.args, decorators: narrow }

/** At most 360 dp wide: as narrow, and on a phone that is narrower still it fits the screen. */
const upTo360: Story['decorators'] = [
  (Story) => (
    <View style={{ flex: 1, maxWidth: 360 }}>
      <Story />
    </View>
  ),
]

/** 104: the longest count, on a phone 360 dp wide: the title wraps, and nothing is shortened. */
export const ScanDueNarrow: Story = {
  args: { ...ScanDue.args, scanDue: { ...SCAN_DUE, ago: 'over a year ago' } },
  decorators: upTo360,
}

/** The card keeps its place under the banners. */
export const OverBudgetSmsOffGettingStarted: Story = {
  args: { ...OverBudgetSmsOff.args, gettingStarted: GettingStarted.args!.gettingStarted },
}

/** An amount in crores (#125): short on the gauge and in its card, exact everywhere else. */
export const LongAmounts: Story = {
  args: {
    summary: {
      total: 11143948,
      count: 18,
      today: 11111111,
      categoryTotals: { ...CATEGORY_TOTALS, 'Food & dining': 11113192 },
    },
  },
}

export const LongAmountsNarrow: Story = { args: LongAmounts.args, decorators: narrow }

/** 28-Home-error. */
export const Failed: Story = { args: { summary: undefined, failed: true, categories: [], recent: [] } }

/** 26-Home-loading. */
export const Loading: Story = { args: { summary: undefined, categories: [], recent: [] } }

/** Long names, lakhs, paise, a letter, Other and an expense with no category. */
export const LongContent: Story = {
  args: {
    budget: 1250000,
    summary: {
      total: 734567.5,
      count: 1204,
      today: 123456,
      categoryTotals: { 'Entertainment and streaming': 234567, Pets: 150000, Other: 100000, Bills: 250000 },
    },
    categories: [
      { id: 1, name: 'Entertainment and streaming', icon: null, colorSlot: 6 },
      { id: 2, name: 'Pets', icon: null, colorSlot: 5 },
      { id: 3, name: 'Other', icon: null, colorSlot: 1 },
      bills,
    ],
    recent: [
      expense(
        1,
        'The Very Long Name Restaurant and Bar Private Limited',
        123456,
        null,
        'sms',
        new Date(2026, 7, 18, 9)
      ),
      expense(2, 'Uber', 99.5, transport, 'manual', new Date(2026, 7, 18, 0, 5)),
    ],
  },
}

/** Recent expenses with no name: the typed one goes by its category, the SMS one is Unknown. */
export const WithoutName: Story = {
  args: {
    recent: [
      expense(1, 'Unknown', 50, food, 'manual', new Date(2026, 7, 18, 9, 12)),
      expense(2, 'Unknown', 265, transport, 'sms', new Date(2026, 7, 18, 8, 40)),
    ],
  },
}
