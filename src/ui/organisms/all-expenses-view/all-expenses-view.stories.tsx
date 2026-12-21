import type { Expense } from '@/types/expense'
import { groupExpensesByDay } from '@/utils/expense/group-expenses-by-day'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { AllExpensesView } from './all-expenses-view'

const noop = () => {}
const NOW = new Date(2026, 7, 18, 9, 30)

const CATEGORIES = {
  food: { name: 'Food & dining', icon: 'utensils', colorSlot: 0 },
  groceries: { name: 'Groceries', icon: 'shopping-cart', colorSlot: 1 },
  transport: { name: 'Transport', icon: 'car', colorSlot: 2 },
  bills: { name: 'Bills', icon: 'receipt', colorSlot: 3 },
  health: { name: 'Health', icon: 'heart-pulse', colorSlot: 4 },
  shopping: { name: 'Shopping', icon: 'shopping-bag', colorSlot: 5 },
}

function expense(
  id: number,
  merchantName: string,
  amount: number,
  category: keyof typeof CATEGORIES | null,
  source: Expense['source'],
  occurredAt: Date
): Expense {
  const look = category ? CATEGORIES[category] : null
  return {
    id,
    merchantName,
    amount,
    source,
    occurredAt,
    categoryName: look?.name ?? 'Uncategorized',
    categoryIcon: look?.icon ?? null,
    categoryColorSlot: look?.colorSlot ?? null,
  }
}

// The expenses of 08-All-expenses. The screen puts the last four under "Earlier"; the app keeps a
// group for each day.
const AUGUST = [
  expense(1, 'Blue Tokai Coffee', 480, 'food', 'sms', new Date(2026, 7, 18, 9, 12)),
  expense(2, 'Uber', 265, 'transport', 'sms', new Date(2026, 7, 18, 8, 40)),
  expense(3, 'BigBasket', 2140, 'groceries', 'statement', new Date(2026, 7, 17)),
  expense(4, 'Chai with Anjali', 120, 'food', 'manual', new Date(2026, 7, 17, 17, 5)),
  expense(5, 'Airtel broadband', 1199, 'bills', 'sms', new Date(2026, 7, 15, 10)),
  expense(6, 'Cult.fit', 1799, 'health', 'statement', new Date(2026, 7, 15)),
  expense(7, 'Petrol · Shell', 2000, 'transport', 'sms', new Date(2026, 7, 12, 19)),
  expense(8, 'Nykaa', 1640, 'shopping', 'statement', new Date(2026, 7, 9)),
]

function manyDays(): Expense[] {
  const merchants = ['Swiggy', 'Zepto', 'Ola', 'Apollo Pharmacy', 'Amazon', 'DMart']
  const categories: (keyof typeof CATEGORIES)[] = ['food', 'groceries', 'transport', 'health', 'shopping', 'groceries']
  return Array.from({ length: 40 }, (_, i) =>
    expense(
      100 + i,
      merchants[i % 6],
      150 + ((i * 137) % 2400),
      categories[i % 6],
      'sms',
      new Date(2026, 6, 31 - Math.floor(i / 2), 20 - (i % 2))
    )
  )
}

const meta = {
  title: 'Organisms/AllExpensesView',
  component: AllExpensesView,
  args: {
    title: 'August expenses',
    month: 'August',
    current: true,
    days: groupExpensesByDay(AUGUST, NOW),
    onBack: noop,
    onOpenExpense: noop,
    onAdd: noop,
    onRetry: noop,
  },
  parameters: { controls: { include: ['title', 'month', 'current', 'failed'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='all-expenses-frame'
        style={{ height: 700 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof AllExpensesView>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** This month (08): Today, Yesterday, then a group for each day. */
export const CurrentMonth: Story = {}

/** A month of another year, opened from History: every day by its date, long enough to scroll. */
export const PastMonth: Story = {
  args: { title: 'July 2025 expenses', month: 'July', current: false, days: groupExpensesByDay(manyDays(), NOW) },
}

/** No name: a typed expense goes by its category, or Unknown with none; an SMS Rose couldn't read is Unknown. */
export const WithoutName: Story = {
  args: {
    days: groupExpensesByDay(
      [
        expense(1, 'Unknown', 50, 'food', 'manual', new Date(2026, 7, 18, 9, 12)),
        expense(2, 'Unknown', 80, null, 'manual', new Date(2026, 7, 18, 9, 5)),
        expense(3, 'Unknown', 265, 'transport', 'sms', new Date(2026, 7, 18, 8, 40)),
      ],
      NOW
    ),
  },
}

/** This month, with no expenses yet. */
export const Empty: Story = { args: { days: [] } }

/** A past month with no expenses. */
export const EmptyPastMonth: Story = {
  args: { title: 'July expenses', month: 'July', current: false, days: [] },
}

/** Loading, once it has taken longer than 300 ms: three skeleton rows. (Before that, only the bar and the add button.) */
export const Loading: Story = { args: { days: undefined, loadingDelay: 0 } }

/** The expenses could not be loaded. */
export const Failed: Story = { args: { days: undefined, failed: true } }
