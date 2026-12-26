import { Button } from '@/ui/atoms/button/button'
import type { Meta, StoryObj } from '@storybook/react-native'
import { SameMerchantRow } from './same-merchant-row'

const meta = {
  title: 'Molecules/SameMerchantRow',
  component: SameMerchantRow,
  args: { name: 'Sunrise Dairy', children: null },
  // The button is not an arg: Storybook cannot take a React element there on the phone, and then shows no story.
  render: (args) => (
    <SameMerchantRow {...args}>
      <Button
        label='Merge'
        kind='secondary'
        size='sm'
      />
    </SameMerchantRow>
  ),
} satisfies Meta<typeof SameMerchantRow>

export default meta

type Story = StoryObj<typeof meta>

/** As a statement import asks it (37). MerchantQuestion is the one of the SMS review. */
export const Playground: Story = {}

/** The user said that it is the same. */
export const Confirmed: Story = { args: { confirmed: true } }
