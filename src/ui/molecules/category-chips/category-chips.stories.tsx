import { STORY_ENTRY_CATEGORIES, STORY_OWN_CATEGORIES } from '@/gallery/story-categories'
import { StoryScroll } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { CategoryChips } from './category-chips'

const meta = {
  title: 'Molecules/CategoryChips',
  component: CategoryChips,
  args: { categories: STORY_ENTRY_CATEGORIES, selectedId: 1, onSelect: () => {} },
} satisfies Meta<typeof CategoryChips>

export default meta

type Story = StoryObj<typeof meta>

/** Tap a chip to pick it. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [selectedId, setSelectedId] = useState(args.selectedId)

    return (
      <StoryScroll>
        <CategoryChips
          {...args}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </StoryScroll>
    )
  },
}

/** Each of the six picked in turn. */
export const EachSelected: Story = {
  render: (args) => (
    <StoryScroll>
      {args.categories.map(({ id }) => (
        <CategoryChips
          key={id}
          {...args}
          selectedId={id}
        />
      ))}
    </StoryScroll>
  ),
}

/** The user's own categories show a letter in their colours; a name too long for the row is cut. */
export const OwnCategories: Story = {
  render: (args) => (
    <StoryScroll>
      <CategoryChips
        {...args}
        categories={STORY_OWN_CATEGORIES}
      />
      <CategoryChips
        {...args}
        categories={STORY_OWN_CATEGORIES}
        selectedId={4}
      />
    </StoryScroll>
  ),
}

/** The small chips under the review card (13), with none and with one picked. */
export const Small: Story = {
  render: (args) => (
    <StoryScroll>
      <CategoryChips
        {...args}
        size='s'
        selectedId={null}
      />
      <CategoryChips
        {...args}
        size='s'
        categories={STORY_OWN_CATEGORIES}
        selectedId={4}
      />
    </StoryScroll>
  ),
}
