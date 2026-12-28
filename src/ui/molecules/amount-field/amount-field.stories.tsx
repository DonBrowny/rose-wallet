import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { AmountField } from './amount-field'

const noop = () => {}

const meta = {
  title: 'Molecules/AmountField',
  component: AmountField,
  args: { value: '', onChangeText: noop },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof AmountField>

export default meta

type Story = StoryObj<typeof meta>

/** Type an amount. */
export const Playground: Story = {
  render: function PlaygroundStory() {
    const [value, setValue] = useState('')
    return (
      <AmountField
        testID='amount-field'
        value={value}
        onChangeText={setValue}
      />
    )
  },
}

export const Forms: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='nothing typed (80)'>
        <AmountField
          value=''
          onChangeText={noop}
        />
      </StorySection>
      <StorySection title='an amount in lakhs with paise'>
        <AmountField
          value='111111.50'
          onChangeText={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}
