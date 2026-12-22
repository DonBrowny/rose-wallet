import { CATEGORIES } from '@/theme/expense-tokens'
import { categoryLook, OTHER_LOOK, tokenLook } from '@/utils/category/category-look'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { CategoriesManageView, type ManagedCategory } from './categories-manage-view'

const noop = () => {}

function yours(id: number, name: string, icon: string | null, colorSlot: number, count: number): ManagedCategory {
  return { id, name, look: categoryLook({ name, icon, colorSlot }), kind: 'yours', count, onStrip: false }
}

// What 72-Categories-manage draws, with Personal care under Built in (the user's decision for #123) and Other last.
const PETS = yours(11, 'Pets', null, 6, 1)
const DAIRY = yours(13, 'Dairy', 'droplet', 2, 6)
const BUILT_IN: ManagedCategory[] = [
  { ...builtIn(1, CATEGORIES.food, 84), onStrip: true },
  { ...builtIn(2, CATEGORIES.grocery, 61), onStrip: true },
  { ...builtIn(3, CATEGORIES.travel, 52), onStrip: true },
  { ...builtIn(4, CATEGORIES.bills, 18), onStrip: true },
  builtIn(5, CATEGORIES.shop, 23),
  {
    id: 12,
    name: 'Personal care',
    look: categoryLook({ name: 'Personal care', icon: 'bath', colorSlot: 4 }),
    kind: 'builtIn',
    count: 12,
    onStrip: false,
  },
  { id: 14, name: 'Other', look: OTHER_LOOK, kind: 'fixed', count: 3, onStrip: false },
]

function builtIn(id: number, token: (typeof CATEGORIES)[keyof typeof CATEGORIES], count: number): ManagedCategory {
  return { id, name: token.label, look: tokenLook(token), kind: 'builtIn', count, onStrip: false }
}

const meta = {
  title: 'Organisms/CategoriesManageView',
  component: CategoriesManageView,
  args: {
    categories: [...BUILT_IN.slice(0, 5), PETS, BUILT_IN[5], DAIRY, BUILT_IN[6]],
    failed: false,
    onBack: noop,
    onNew: noop,
    onHomeStrip: noop,
    onEdit: noop,
    onRetry: noop,
  },
  parameters: { controls: { include: ['failed'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='categories-manage-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof CategoriesManageView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** The whole list laid out at once, and the frame showing its end. */
const lowerHalf: Decorator = (Story) => (
  <View style={storyStyles.lower}>
    <Story />
  </View>
)

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** As 72 draws it: two of the user's own, the built-in ones with four on the Home strip, and Other last. */
export const Full: Story = {}

/** The end of the list: Personal care, and Other, which cannot be opened. */
export const End: Story = { decorators: [lowerHalf] }

/** No categories of the user's own yet. */
export const NoneOfYours: Story = { args: { categories: BUILT_IN } }

/** Nothing on the Home strip: the link says so, and the intro leaves out its second sentence. */
export const NothingOnStrip: Story = {
  args: { categories: BUILT_IN.map((category) => ({ ...category, onStrip: false })) },
}

/** Only categories of the user's own and Other: no Built in list header without built-in ones. */
export const OnlyYours: Story = { args: { categories: [PETS, DAIRY, BUILT_IN[6]] } }

/** The longest names, large counts and a strip of long names, on a phone 360 dp wide. */
export const LongNarrow: Story = {
  args: {
    categories: [
      { ...yours(21, 'Weekend trips with fa', 'plane', 5, 123456), onStrip: true },
      { ...yours(22, 'Mmmmmmmmmmmmmmmmmmmm', null, 7, 1), onStrip: true },
      { ...BUILT_IN[0], name: 'Food & dining', count: 98765, onStrip: true },
      { ...BUILT_IN[5], onStrip: true },
      BUILT_IN[6],
    ],
  },
  decorators: [narrow],
}

/** The categories are loading: an empty page, no "+ New". */
export const Loading: Story = { args: { categories: undefined } }

/** The categories could not be loaded. */
export const Failed: Story = { args: { categories: undefined, failed: true } }

const storyStyles = StyleSheet.create({
  frame: {
    height: 700,
    overflow: 'hidden',
  },
  // Taller than the list, so nothing scrolls, and lifted so the frame shows its last 700 dp.
  lower: {
    height: 1000,
    marginTop: -300,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
