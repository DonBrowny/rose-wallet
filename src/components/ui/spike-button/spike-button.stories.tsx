import type { Meta, StoryObj } from '@storybook/react-native'
import { SpikeButton } from './spike-button'

const meta = {
  title: 'Spike/SpikeButton',
  component: SpikeButton,
  args: {
    label: 'Add expense',
  },
} satisfies Meta<typeof SpikeButton>

export default meta

type Story = StoryObj<typeof meta>

export const Filled: Story = {}

export const Outlined: Story = {
  args: {
    variant: 'outlined',
  },
}

export const Disabled: Story = {
  args: {
    disabled: true,
  },
}
