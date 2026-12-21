import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import { formatTypedAmount, typeAmount } from '@/utils/expense/type-amount'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { AmountKeypad } from './amount-keypad'

const meta = {
  title: 'Molecules/AmountKeypad',
  component: AmountKeypad,
  args: { onKey: () => {} },
} satisfies Meta<typeof AmountKeypad>

export default meta

type Story = StoryObj<typeof meta>

/** Type an amount; a long press on delete clears it. */
export const Playground: Story = {
  render: function PlaygroundStory() {
    const [amount, setAmount] = useState('')

    return (
      <StoryScroll>
        <StorySection title='amount'>
          <Text
            variant='headingSm'
            tabular
          >{`₹${formatTypedAmount(amount)}`}</Text>
        </StorySection>
        <AmountKeypad onKey={(key) => setAmount((current) => typeAmount(current, key))} />
      </StoryScroll>
    )
  },
}
