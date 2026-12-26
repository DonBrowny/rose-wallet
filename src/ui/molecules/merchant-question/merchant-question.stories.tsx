import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { MerchantQuestion } from './merchant-question'

const meta = {
  title: 'Molecules/MerchantQuestion',
  component: MerchantQuestion,
  args: { name: 'Swiggy', confirmed: false, onAnswer: () => {}, testID: 'question' },
} satisfies Meta<typeof MerchantQuestion>

export default meta

type Story = StoryObj<typeof meta>

/** Answer it, and take a Yes back with Change. */
export const Playground: Story = {
  render: function Asked(args) {
    const [confirmed, setConfirmed] = useState(args.confirmed)
    return (
      <MerchantQuestion
        {...args}
        confirmed={confirmed}
        onAnswer={(answer) => setConfirmed(answer === 'same')}
      />
    )
  },
}

/** Asked, answered with Yes, and with a long name at 320 dp, the width of a card on a 360 dp phone. */
export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='Asked'>
        <MerchantQuestion {...args} />
      </StorySection>
      <StorySection title='Yes'>
        <MerchantQuestion
          {...args}
          confirmed
        />
      </StorySection>
      <StorySection title='Long name, 320 dp'>
        <View style={{ width: 320, gap: 12 }}>
          <MerchantQuestion
            {...args}
            name='Sunrise Dairy and Milk Products Cooperative'
          />
          <MerchantQuestion
            {...args}
            name='Sunrise Dairy and Milk Products Cooperative'
            confirmed
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}
