import type { CategoryTotal } from '@/types/expense'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { CategoriesView } from './categories-view'

const noop = () => {}

function category(
  categoryId: number | null,
  categoryName: string,
  categoryIcon: string | null,
  categoryColorSlot: number | null,
  total: number,
  count: number
): CategoryTotal {
  return { categoryId, categoryName, categoryIcon, categoryColorSlot, total, count }
}

// The categories of 07-Categories.
const AUGUST = [
  category(8, 'Rent & home', 'house', 7, 9000, 1),
  category(2, 'Groceries', 'shopping-cart', 1, 6340, 6),
  category(4, 'Bills', 'receipt', 3, 5499, 4),
  category(3, 'Transport', 'car', 2, 5165, 6),
  category(1, 'Food & dining', 'utensils', 0, 4400, 8),
  category(5, 'Shopping', 'shopping-bag', 4, 3840, 4),
  category(6, 'Health', 'heart-pulse', 5, 3199, 3),
  category(7, 'Entertainment', 'clapperboard', 6, 977, 2),
]

const LARGE = [
  category(1, 'Weekend trips with the whole family and friends from college', 'plane', 5, 12345678.5, 1234),
  category(2, 'Rent & home', 'house', 7, 2500000, 1),
  category(3, 'Groceries', 'shopping-cart', 1, 640.25, 6),
]

const meta = {
  title: 'Organisms/CategoriesView',
  component: CategoriesView,
  args: { month: 'August', totals: AUGUST, onBack: noop, onRetry: noop },
  parameters: { controls: { include: ['month', 'failed'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='categories-frame'
        style={{ height: 700 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof CategoriesView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={{ flex: 1, width: 360 }}>
    <Story />
  </View>
)

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** A month in eight categories (07). */
export const Month: Story = {}

/** The user's own category with a letter, Other, and expenses with no category. */
export const OwnAndNeutral: Story = {
  args: {
    totals: [
      category(8, 'Rent & home', 'house', 7, 9000, 1),
      category(null, 'Uncategorized', null, null, 5200, 7),
      category(9, 'Other', null, 8, 3100, 2),
      category(10, 'Pets', null, 8, 1250, 1),
      category(1, 'Food & dining', 'utensils', 0, 40, 1),
    ],
  },
}

/** Everything in one category. */
export const OneCategory: Story = { args: { totals: [category(1, 'Food & dining', 'utensils', 0, 480, 1)] } }

/** More categories than fit: the list scrolls. */
export const Many: Story = {
  args: {
    totals: [
      ...AUGUST,
      ...['Pets', 'Gym', 'Books', 'Garden', 'Music', 'Charity'].map((name, index) =>
        category(20 + index, name, null, index, 900 - index * 100, 1)
      ),
    ],
  },
}

/** A long name, large amounts and paise on a phone 360 dp wide. */
export const LargeNarrow: Story = { args: { totals: LARGE }, decorators: [narrow] }

/** Nothing spent this month yet. */
export const Empty: Story = { args: { totals: [] } }

/** Loading, once it has taken longer than 300 ms. (Before that, only the bar.) */
export const Loading: Story = { args: { totals: undefined, loadingDelay: 0 } }

/** The categories could not be loaded. */
export const Failed: Story = { args: { totals: undefined, failed: true } }
