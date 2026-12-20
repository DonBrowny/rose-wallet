import type { Meta, StoryObj } from '@storybook/react-native'
import { BudgetPrompt } from './budget-prompt'

const meta = {
  title: 'Organisms/BudgetPrompt',
  component: BudgetPrompt,
  args: { month: 'August', spent: 38420, count: 34, daysLeft: 14, onSetBudget: () => {} },
} satisfies Meta<typeof BudgetPrompt>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const OneExpense: Story = { args: { spent: 480, count: 1, daysLeft: 1 } }

export const LargeAmount: Story = { args: { month: 'September', spent: 12345678, count: 1204 } }
