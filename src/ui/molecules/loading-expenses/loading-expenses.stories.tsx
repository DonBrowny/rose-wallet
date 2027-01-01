import type { Meta, StoryObj } from '@storybook/react-native'
import { LoadingExpenses } from './loading-expenses'

const meta = {
  title: 'Molecules/LoadingExpenses',
  component: LoadingExpenses,
  args: { delay: 0 },
} satisfies Meta<typeof LoadingExpenses>

export default meta

type Story = StoryObj<typeof meta>

/** Shown at once. */
export const Playground: Story = {}
