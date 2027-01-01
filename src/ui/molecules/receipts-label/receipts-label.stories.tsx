import type { Meta, StoryObj } from '@storybook/react-native'
import { ReceiptsLabel } from './receipts-label'

const meta = {
  title: 'Molecules/ReceiptsLabel',
  component: ReceiptsLabel,
  args: { count: 3 },
} satisfies Meta<typeof ReceiptsLabel>

export default meta

type Story = StoryObj<typeof meta>

/** Change the count in the controls panel. */
export const Playground: Story = {}
