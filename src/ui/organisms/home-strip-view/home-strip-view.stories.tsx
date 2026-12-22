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

/** Tap to choose and clear: the others dim while four are chosen, and Save waits for four. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [selected, setSelected] = useState(args.selected)

    return (
      <HomeStripView
        {...args}
        selected={selected}
        onToggle={(id) => setSelected((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]))}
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
