import { SEVEN_LINES, SWIGGY, UNKNOWN } from '@/gallery/sample-spends'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { ReviewMessage } from './review-message'

const meta = {
  title: 'Molecules/ReviewMessage',
  component: ReviewMessage,
  args: { message: SWIGGY.message, isOpen: false, onToggle: () => {} },
} satisfies Meta<typeof ReviewMessage>

export default meta

type Story = StoryObj<typeof meta>

/** A tap opens it, and another closes it. */
export const Playground: Story = {
  render: function Toggled(args) {
    const [isOpen, setIsOpen] = useState(args.isOpen)
    return (
      <ReviewMessage
        {...args}
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
      />
    )
  },
}

/** Closed and open, at 290 dp, the width in a card on a 360 dp phone. */
export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <View style={{ width: 290, gap: 20 }}>
        <StorySection title='One long line'>
          <ReviewMessage {...args} />
          <ReviewMessage
            {...args}
            isOpen
          />
        </StorySection>
        <StorySection title='Seven lines'>
          <ReviewMessage
            {...args}
            message={SEVEN_LINES.message}
          />
          <ReviewMessage
            {...args}
            message={SEVEN_LINES.message}
            isOpen
          />
        </StorySection>
        <StorySection title='Starts with an empty line'>
          <ReviewMessage
            {...args}
            message={`\n \n${SEVEN_LINES.message}`}
          />
        </StorySection>
        <StorySection title='Fits on the line'>
          <ReviewMessage
            {...args}
            message={UNKNOWN.message}
          />
        </StorySection>
      </View>
    </StoryScroll>
  ),
}
