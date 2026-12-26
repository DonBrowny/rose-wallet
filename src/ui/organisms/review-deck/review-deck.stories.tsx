import { LONG, NOW, SPENDS, SWIGGY } from '@/gallery/sample-spends'
import { STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import { StoryScroll } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ReviewDeck } from './review-deck'

const meta = {
  title: 'Organisms/ReviewDeck',
  component: ReviewDeck,
  args: {
    spends: SPENDS,
    now: NOW,
    categories: STORY_PICKER_CATEGORIES,
    onSelectCategory: () => {},
    onAnswerMerchant: () => {},
    onAdd: async (): Promise<boolean> => false,
    onSkip: async (): Promise<boolean> => false,
    onAddMore: () => {},
    onOneByOne: () => {},
  },
  decorators: [
    (Story) => (
      <StoryScroll>
        <Story />
      </StoryScroll>
    ),
  ],
} satisfies Meta<typeof ReviewDeck>

export default meta

type Story = StoryObj<typeof meta>

/** A card that is swiped comes back here. The whole flow is in SmsReviewView. */
export const Playground: Story = {}

/** The last card: nothing behind it. */
export const LastCard: Story = { args: { spends: [SWIGGY] } }

/** A card behind the top one with a longer message does not show under it. */
export const LongBehind: Story = { args: { spends: [SWIGGY, LONG] } }
