import type { Meta, StoryObj } from '@storybook/react-native'
import { DailyStrip } from './daily-strip'

const meta = {
  title: 'Molecules/DailyStrip',
  component: DailyStrip,
  args: { safePerDay: 1541, daysLeft: 14, today: 745, overDaily: false },
} satisfies Meta<typeof DailyStrip>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const OverDaily: Story = { args: { safePerDay: 1229, today: 2240, overDaily: true } }

export const NothingYet: Story = { args: { safePerDay: 1935, daysLeft: 31, today: 0 } }

export const LastDay: Story = { args: { daysLeft: 1 } }

/** Over the month's budget (25-Home-over). */
export const BudgetUsedUp: Story = { args: { safePerDay: 0, overDaily: true, budgetUsedUp: true } }

export const BudgetUsedUpNothingToday: Story = { args: { safePerDay: 0, today: 0, budgetUsedUp: true } }

/** Amounts too long for one line with their notes. */
export const LargeAmounts: Story = { args: { safePerDay: 123456, today: 1234567, overDaily: true } }
