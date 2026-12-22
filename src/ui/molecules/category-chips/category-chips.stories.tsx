import {
  STORY_ENTRY_CATEGORIES,
  STORY_OWN_CATEGORIES,
  STORY_PICKER_CATEGORIES,
  STORY_SEARCH_CATEGORIES,
} from '@/gallery/story-categories'
import { StoryScroll } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { CategoryChips, type CategoryChipsCategory } from './category-chips'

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

const PETS: CategoryChipsCategory = { id: 12, name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 6 } }

/** Makes the category at once, as the screen's database would. */
async function createCategory(name: string): Promise<CategoryChipsCategory> {
  return {
    ...PETS,
    id: 99,
    name,
    look: { ...PETS.look, letter: name[0].toUpperCase() } as CategoryChipsCategory['look'],
  }
}

/** 66: the review card's chips, "+ New" last. Tap it, type a name and ✓: the new chip is chosen, with its line (68). */
export const WithNew: Story = {
  args: { categories: STORY_PICKER_CATEGORIES, size: 's', selectedId: null, onCreateCategory: createCategory },
  render: function WithNewStory(args) {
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

/** 67: naming "Grocery". Four chips stay, the field counts to 20, and Groceries is offered first. */
export const NamingCloseMatch: Story = {
  args: { ...WithNew.args, startNaming: 'Grocery' },
}

/** Naming a new name: no close match. */
export const NamingNew: Story = {
  args: { ...WithNew.args, startNaming: 'Pets' },
}

/** Naming, nothing typed yet: ✓ is off. */
export const NamingEmpty: Story = {
  args: { ...WithNew.args, startNaming: '' },
}

/** The category could not be made: the field stays, with the line that says so. */
export const CreateFailed: Story = {
  args: { ...WithNew.args, startNaming: 'Pets', startFailed: true },
}

/** 68: Pets just made, chosen, with its line. It is not on the Home strip. */
export const Created: Story = {
  args: {
    ...WithNew.args,
    categories: [...STORY_PICKER_CATEGORIES, PETS],
    selectedId: PETS.id,
    startCreated: PETS,
  },
}

/** Twelve categories with "+ New": every chip shows, "+ New" last. */
export const TwelveWithNew: Story = {
  args: { ...WithNew.args, categories: STORY_SEARCH_CATEGORIES.slice(0, 12), selectedId: 11 },
}

/**
 * Thirteen categories with "+ New": the four used most lately and "Search" in place of "+ New". Tap Search, type, and
 * choose or create.
 */
export const Search: Story = {
  args: { ...WithNew.args, categories: STORY_SEARCH_CATEGORIES, selectedId: 2 },
  render: WithNew.render,
}

/** Thirteen, with a category not used lately chosen: it comes first, then three recent ones. */
export const SearchChosenNotRecent: Story = {
  args: { ...Search.args, selectedId: 13 },
  render: WithNew.render,
}

/** The search open with "Pet care" typed: Create first, then up to three close matches. */
export const SearchTyping: Story = {
  args: { ...Search.args, startQuery: 'Pet care' },
  render: WithNew.render,
}

/** The search open, nothing typed yet: only the field. */
export const SearchEmpty: Story = {
  args: { ...Search.args, startQuery: '' },
  render: WithNew.render,
}

/** Making the category from the search failed: the search stays, with the line that says so. */
export const SearchCreateFailed: Story = {
  args: { ...Search.args, startQuery: 'Pet care', startFailed: true },
  render: WithNew.render,
}
