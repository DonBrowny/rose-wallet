import { STORY_OWN_CATEGORIES, STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { OnboardingCategoriesView, type OnboardingCategory } from './onboarding-categories-view'

const noop = () => {}

/** The design's ten, as a new user is offered them. */
const TEN: OnboardingCategory[] = STORY_PICKER_CATEGORIES.map(({ name, look }) => ({ name, look }))

/** A user's own categories: five of the ten, letters, Other and a very long name. */
const OWN: OnboardingCategory[] = [
  ...TEN.slice(0, 5),
  ...STORY_OWN_CATEGORIES.map(({ name, look }) => ({ name, look })),
]

/** A user with many categories of their own. */
const MANY: OnboardingCategory[] = [
  ...OWN,
  ...['Vegetables', 'Fruits', 'Utilities', 'Personal care', 'Kids', 'Car loan', 'Insurance', 'Charity'].map(
    (name, index) => ({ name, look: { kind: 'letter' as const, letter: name[0], slot: index } })
  ),
]

const meta = {
  title: 'Organisms/OnboardingCategoriesView',
  component: OnboardingCategoriesView,
  // 03-Onboarding-categories: the ten, the first four chosen.
  args: {
    categories: TEN,
    selected: TEN.slice(0, 4).map((category) => category.name),
    failed: false,
    saving: false,
    onToggle: noop,
    onAdd: noop,
    onBack: noop,
    onFinish: noop,
    onRetry: noop,
  },
  parameters: { controls: { include: ['selected', 'failed', 'saving'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='onboarding-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof OnboardingCategoriesView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Tap to choose and clear: the others fade while four are chosen. "Add your own" adds one, chosen if there is room. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [selected, setSelected] = useState(args.selected)
    const [categories, setCategories] = useState(args.categories ?? [])

    return (
      <OnboardingCategoriesView
        {...args}
        categories={categories}
        selected={selected}
        onToggle={(name) =>
          setSelected((names) => (names.includes(name) ? names.filter((other) => other !== name) : [...names, name]))
        }
        onAdd={(name) => {
          setCategories((current) => [...current, { name, look: { kind: 'letter', letter: name[0], slot: 0 } }])
          setSelected((names) => (names.length < 4 ? [...names, name] : names))
        }}
      />
    )
  },
}

/** Four chosen, the others faded, and the line under them (03). */
export const Full: Story = {}

/** Two chosen: nothing fades. */
export const TwoChosen: Story = { args: { selected: ['Groceries', 'Health'] } }

/** None chosen: Start tracking still goes on, with an empty Home strip. */
export const NoneChosen: Story = { args: { selected: [] } }

/** An existing user's own categories, a letter, Other and a long name, on a phone 360 dp wide. */
export const OwnNarrow: Story = {
  args: { categories: OWN, selected: ['Food & dining', 'Pets', 'Other', STORY_OWN_CATEGORIES[3].name] },
  decorators: [narrow],
}

/** Many categories of their own: the page scrolls, the buttons stay. */
export const Many: Story = { args: { categories: MANY, selected: ['Kids'] } }

/** Being saved: Start tracking is off. */
export const Saving: Story = { args: { saving: true } }

/** The categories are loading: none shown, Start tracking off. */
export const Loading: Story = { args: { categories: undefined, selected: [] } }

/** "Add your own" pressed and "Grocery" typed: Groceries is offered first. */
export const NamingCloseMatch: Story = { args: { selected: ['Health'], startNaming: 'Grocery' } }

/** "Add your own" pressed and a new name typed. */
export const NamingNew: Story = { args: { selected: ['Health'], startNaming: 'Pets' } }

/** Pets just added by its letter, chosen, with its line. */
export const Added: Story = {
  args: {
    categories: [...TEN, { name: 'Pets', look: { kind: 'letter', letter: 'P', slot: 0 } }],
    selected: ['Health', 'Pets'],
    startAdded: 'Pets',
  },
}

/** The categories could not be loaded. */
export const Failed: Story = { args: { categories: undefined, selected: [], failed: true } }

const storyStyles = StyleSheet.create({
  frame: {
    height: 780,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
