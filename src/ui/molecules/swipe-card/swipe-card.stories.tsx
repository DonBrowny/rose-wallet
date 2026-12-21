import { NOW, SPENDS } from '@/gallery/sample-spends'
import { StoryScroll } from '@/gallery/story-layout'
import { ReviewCard } from '@/ui/molecules/review-card/review-card'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { SwipeCard } from './swipe-card'

const meta = {
  title: 'Molecules/SwipeCard',
  component: SwipeCard,
  args: { onLeave: async () => true, children: null },
} satisfies Meta<typeof SwipeCard>

export default meta

type Story = StoryObj<typeof meta>

/** Swipe it right or left: the next card comes. */
export const Playground: Story = {
  render: function Swiped() {
    const [index, setIndex] = useState(0)
    return (
      <StoryScroll>
        <SwipeCard
          key={index}
          onLeave={async () => {
            setIndex((index + 1) % SPENDS.length)
            return true
          }}
        >
          <ReviewCard
            spend={SPENDS[index]}
            now={NOW}
          />
        </SwipeCard>
      </StoryScroll>
    )
  },
}

/** A card that could not be added or skipped comes back. */
export const ComesBack: Story = {
  render: () => (
    <StoryScroll>
      <SwipeCard onLeave={async () => false}>
        <ReviewCard
          spend={SPENDS[0]}
          now={NOW}
        />
      </SwipeCard>
    </StoryScroll>
  ),
}
