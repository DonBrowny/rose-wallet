import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { CategoryEditView, type EditedCategory } from './category-edit-view'

const noop = () => {}

// What 73-Category-edit draws: Pets, with the paw print on colour 7.
const PETS: EditedCategory = {
  name: 'Pets',
  icon: 'paw-print',
  colorSlot: 6,
  kind: 'yours',
  count: 1,
  total: 1240,
  onStrip: false,
}

const FOOD: EditedCategory = {
  name: 'Food & dining',
  icon: 'utensils',
  colorSlot: 0,
  kind: 'builtIn',
  count: 84,
  total: 18450,
  onStrip: true,
}

const OTHER_NAMES = ['Food & dining', 'Groceries', 'Transport', 'Bills', 'Shopping', 'Dairy', 'Other']

const meta = {
  title: 'Organisms/CategoryEditView',
  component: CategoryEditView,
  args: {
    category: PETS,
    isNew: false,
    otherNames: OTHER_NAMES,
    failed: false,
    missing: false,
    busy: false,
    onSave: noop,
    onDelete: noop,
    onBack: noop,
    onRetry: noop,
  },
  parameters: { controls: { include: ['isNew', 'failed', 'missing', 'busy'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='category-edit-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof CategoryEditView>

export default meta

type Story = StoryObj<typeof meta>

/** The whole form laid out at once, and the frame showing its end: the colours, Delete and Save. */
const lowerHalf: Decorator = (Story) => (
  <View style={storyStyles.lower}>
    <Story />
  </View>
)

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Change the props in the controls panel; type a name, pick an icon and a colour. */
export const Playground: Story = {}

/** As 73 draws it: Pets with the paw print on colour 7. */
export const Yours: Story = {}

/** The end of the form: the colours, Delete category with its note, and Save. */
export const YoursEnd: Story = { decorators: [lowerHalf] }

/** Pets with its letter: the first icon choice, and the letter in the preview. */
export const Letter: Story = { args: { category: { ...PETS, icon: null } } }

/** A built-in category: the name cannot change, its own icon comes after the letter, and there is no Delete. */
export const BuiltIn: Story = { args: { category: FOOD } }

/** The end of a built-in category's form: no Delete. */
export const BuiltInEnd: Story = { args: { category: FOOD }, decorators: [lowerHalf] }

/** "+ New": no name yet, the letter on the next free colour, Save off and no Delete. */
export const New: Story = {
  args: {
    isNew: true,
    category: { name: '', icon: null, colorSlot: 3, kind: 'yours', count: 0, total: 0, onStrip: false },
  },
}

/** A name another category has, in other capitals: it says so, and Save is off. */
export const NameTaken: Story = { args: { startName: 'groceries' } }

/** Other, a name Rose keeps: it says so, and Save is off. */
export const NameReserved: Story = { args: { startName: 'other' } }

/** Saving: Save and Delete are off. */
export const Busy: Story = { args: { busy: true } }

/** The delete dialog, for a category with expenses on the Home strip. */
export const ConfirmDelete: Story = {
  args: { category: { ...PETS, count: 12, onStrip: true }, startConfirmDelete: true },
}

/** A name made before the 20-character limit, shown whole, a large count and total, on a phone 360 dp wide. */
export const LongNarrow: Story = {
  args: {
    category: { ...PETS, name: 'Weekend trips with family', icon: 'plane', count: 123456, total: 98765432.5 },
  },
  decorators: [narrow],
}

/** Loading: an empty page. */
export const Loading: Story = { args: { category: undefined } }

/** It could not be loaded. */
export const Failed: Story = { args: { category: undefined, failed: true } }

/** It is gone: deleted meanwhile. */
export const Missing: Story = { args: { category: undefined, missing: true } }

const storyStyles = StyleSheet.create({
  frame: {
    height: 700,
    overflow: 'hidden',
  },
  // Taller than the form, so nothing scrolls, and lifted so the frame shows its last 700 dp.
  lower: {
    height: 1000,
    marginTop: -300,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
