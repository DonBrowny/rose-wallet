import { LONG, NOW, SEVEN_LINES, SPENDS, SWIGGY, UNKNOWN } from '@/gallery/sample-spends'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { ReviewListCard } from './review-list-card'

const noop = () => {}

const meta = {
  title: 'Molecules/ReviewListCard',
  component: ReviewListCard,
  args: {
    spend: SWIGGY,
    now: NOW,
    isMessageOpen: false,
    onToggleMessage: noop,
    onPressCategory: noop,
    onAnswerMerchant: noop,
    onSkip: noop,
    onAdd: noop,
  },
} satisfies Meta<typeof ReviewListCard>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The three spends the design draws, from today and from yesterday, each with one line of its message (#212). */
export const Spends: Story = {
  render: (args) => (
    <StoryScroll>
      {SPENDS.map((spend) => (
        <ReviewListCard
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
        <ReviewListCard
          {...args}
          spend={UNKNOWN}
        />
      </StorySection>
      <StorySection title='Long, 320 dp'>
        <View style={{ width: 320 }}>
          <ReviewListCard
            {...args}
            spend={LONG}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

/** After a tap on the message: all of it, in place. */
export const MessageOpen: Story = { args: { spend: SEVEN_LINES, isMessageOpen: true } }
