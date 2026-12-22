import { STORY_OWN_CATEGORIES, STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { HomeStripView } from './home-strip-view'

const noop = () => {}

const meta = {
  title: 'Organisms/HomeStripView',
  component: HomeStripView,
  // The categories and choice of 57-Categories-edit.
  args: {
    categories: STORY_PICKER_CATEGORIES,
    selected: [1, 2, 3, 4],
    failed: false,
    onToggle: noop,
    onCreateCategory: async () => {},
    onBack: noop,
    onCancel: noop,
    onSave: noop,
    onRetry: noop,
  },
  parameters: { controls: { include: ['selected', 'failed', 'saving'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='home-strip-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof HomeStripView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/**
 * Tap to choose and clear: the others dim while four are chosen, and Save waits for four. "Add your own" adds a
 * category, chosen if there is room.
 */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [selected, setSelected] = useState(args.selected)
    const [categories, setCategories] = useState(args.categories ?? [])

    return (
      <HomeStripView
        {...args}
        categories={categories}
        selected={selected}
        onToggle={(id) => setSelected((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]))}
        onCreateCategory={async (name) => {
          const id = 100 + categories.length
          setCategories([...categories, { id, name, look: { kind: 'letter', letter: name[0], slot: 0 } }])
          setSelected((ids) => (ids.length < 4 ? [...ids, id] : ids))
        }}
      />
    )
  },
}

/** Four chosen, the others dimmed (57). */
export const Full: Story = {}

/** Two chosen: nothing dims, and Save waits for two more. */
export const TwoChosen: Story = { args: { selected: [2, 7] } }

/** None chosen yet. */
export const NoneChosen: Story = { args: { selected: [] } }

/** The user's own categories, Other and a long name, on a phone 360 dp wide. */
export const OwnNarrow: Story = {
  args: {
    categories: [...STORY_PICKER_CATEGORIES.slice(0, 5), ...STORY_OWN_CATEGORIES.map((c) => ({ ...c, id: c.id + 10 }))],
    selected: [1, 11, 13, 14],
  },
  decorators: [narrow],
}

/** Fewer than four categories: all of them are needed. */
export const FewerThanFour: Story = { args: { categories: STORY_PICKER_CATEGORIES.slice(0, 3), selected: [1] } }

/** No categories at all. */
export const NoCategories: Story = { args: { categories: [], selected: [] } }

/** Four chosen and being saved: Save is off. */
export const Saving: Story = { args: { saving: true } }

/** The categories are loading: an empty page, Save off. */
export const Loading: Story = { args: { categories: undefined, selected: [] } }

// Six categories, so "Add your own" under the grid is in the frame.
const SIX = STORY_PICKER_CATEGORIES.slice(0, 6)

/** "Add your own" with a name typed, two chosen. */
export const AddingName: Story = { args: { categories: SIX, selected: [2, 5], startName: 'Pets' } }

/** "Add your own" with a name close to one there is: it is offered first. */
export const AddingCloseMatch: Story = { args: { categories: SIX, selected: [2, 5], startName: 'grocery' } }

/** Pets just made from "Add your own": chosen, by its letter, with its line. */
export const Added: Story = {
  args: {
    categories: [...SIX, { id: 12, name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 6 } }],
    selected: [2, 5, 12],
    startAdded: 'Pets',
  },
}

/** "Add your own" could not make the category: the name stays, with the line that says so. */
export const AddFailed: Story = {
  args: { categories: SIX, selected: [2, 5], startName: 'Pets', startCreateFailed: true },
}

/** The categories could not be loaded. */
export const Failed: Story = { args: { categories: undefined, selected: [], failed: true } }

const storyStyles = StyleSheet.create({
  frame: {
    height: 700,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
