import { RECEIPT_EXPENSES } from '@/gallery/sample-receipts'
import { screenFrame } from '@/gallery/story-layout.styles'
import { groupExpensesByMonth } from '@/utils/receipt/group-expenses-by-month'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ReceiptsView } from './receipts-view'

const noop = () => {}

const meta = {
  title: 'Organisms/ReceiptsView',
  component: ReceiptsView,
  args: { months: groupExpensesByMonth(RECEIPT_EXPENSES), onBack: noop, onOpenExpense: noop, onRetry: noop },
  parameters: { controls: { include: ['failed'] }, hideFullScreenButton: true },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='receipts-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof ReceiptsView>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** 99. */
export const List: Story = {}

/** 100. */
export const Empty: Story = { args: { months: [] } }

/** They take longer to load than a moment. */
export const Loading: Story = { args: { months: undefined, loadingDelay: 0 } }

export const Failed: Story = { args: { months: undefined, failed: true } }

/** A long merchant, a large amount, a typed expense with no name and an old one, on a phone 360 dp wide. */
export const LongNarrow: Story = {
  args: {
    months: groupExpensesByMonth([
      {
        ...RECEIPT_EXPENSES[0],
        merchantName: 'Sri Lakshmi Venkateswara Provision Stores and General Merchants',
        amount: 111111.5,
        occurredAt: new Date(2026, 8, 28, 18, 42),
        receiptCount: 5,
      },
      { ...RECEIPT_EXPENSES[1], merchantName: 'Unknown', occurredAt: new Date(2026, 8, 3, 9, 0) },
      { ...RECEIPT_EXPENSES[2], occurredAt: new Date(2019, 1, 9) },
    ]),
  },
  decorators: [
    (Story) => (
      <View style={storyStyles.narrow}>
        <Story />
      </View>
    ),
  ],
}

const storyStyles = StyleSheet.create((_theme, rt) => ({
  frame: {
    height: screenFrame(735, rt.screen.height),
  },
  narrow: {
    flex: 1,
    width: 360,
  },
}))
