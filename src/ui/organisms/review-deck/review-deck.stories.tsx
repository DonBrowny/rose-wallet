import { LONG, NOW, SPENDS, SWIGGY } from '@/gallery/sample-spends'
import { STORY_PICKER_CATEGORIES, STORY_SEARCH_CATEGORIES } from '@/gallery/story-categories'
import { StoryScroll } from '@/gallery/story-layout'
import type { SwipeCardHandle } from '@/ui/molecules/swipe-card/swipe-card'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useRef } from 'react'
import { ReviewDeck, ReviewDeckActions, type ReviewDeckProps } from './review-deck'

const PETS: PickerCategory = { id: 12, name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 6 } }

async function createCategory(name: string): Promise<PickerCategory> {
  return { ...PETS, id: 99, name }
}

function DeckWithActions(props: ReviewDeckProps) {
  const card = useRef<SwipeCardHandle>(null)
  return (
    <>
      <StoryScroll>
        <ReviewDeck
          {...props}
          ref={card}
        />
      </StoryScroll>
      <ReviewDeckActions
        card={card}
        offers={props.offers}
        onAddMore={() => {}}
        onOneByOne={() => {}}
      />
    </>
  )
}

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
  },
  render: (args) => <DeckWithActions {...args} />,
} satisfies Meta<typeof ReviewDeck>

export default meta

type Story = StoryObj<typeof meta>

/** A card that is swiped comes back here. The whole flow is in SmsReviewView. */
export const Playground: Story = {}

/** The last card: nothing behind it. */
export const LastCard: Story = { args: { spends: [SWIGGY] } }

/** A card behind the top one with a longer message does not show under it. */
export const LongBehind: Story = { args: { spends: [SWIGGY, LONG] } }

/** 67: "+ New" pressed and "Grocery" typed: four chips stay, and Groceries is offered first. */
export const NamingCategory: Story = {
  args: { onCreateCategory: createCategory, startChips: { startNaming: 'Grocery' } },
}

/** 68: Pets just made from "+ New", chosen for the card, with its line. */
export const CategoryCreated: Story = {
  args: {
    categories: [...STORY_PICKER_CATEGORIES, PETS],
    spends: [{ ...SWIGGY, category: PETS }],
    onCreateCategory: createCategory,
    startChips: { startCreated: PETS },
  },
}

/** Thirteen categories, "Search" pressed and "Pet care" typed: Create first, then the close matches. */
export const SearchingCategory: Story = {
  args: {
    categories: STORY_SEARCH_CATEGORIES,
    onCreateCategory: createCategory,
    startChips: { startQuery: 'Pet care' },
  },
}
