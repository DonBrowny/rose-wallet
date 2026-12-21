import { LONG, NOW, SPENDS, SWIGGY, UNKNOWN } from '@/gallery/sample-spends'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { ReviewCard } from './review-card'

const meta = {
  title: 'Molecules/ReviewCard',
  component: ReviewCard,
  args: { spend: SWIGGY, now: NOW },
} satisfies Meta<typeof ReviewCard>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The three spends the design draws: from today and from yesterday. */
export const Spends: Story = {
  render: (args) => (
    <StoryScroll>
      {SPENDS.map((spend) => (
        <ReviewCard
          key={spend.id}
          {...args}
          spend={spend}
        />
      ))}
    </StoryScroll>
  ),
}

/** Nothing known but the amount; and everything long, at 320 dp, the width of a card on a 360 dp phone. */
export const Edges: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='No merchant, account or category'>
        <ReviewCard
          {...args}
          spend={UNKNOWN}
        />
      </StorySection>
      <StorySection title='Long, 320 dp'>
        <View style={{ width: 320 }}>
          <ReviewCard
            {...args}
            spend={LONG}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}
