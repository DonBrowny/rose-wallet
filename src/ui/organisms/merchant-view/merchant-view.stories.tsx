import { STORY_PICKER_CATEGORIES } from '@/gallery/story-categories'
import { CATEGORIES } from '@/theme/expense-tokens'
import { tokenLook, UNCATEGORIZED_LOOK } from '@/utils/category/category-look'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MerchantView, type MerchantDetails } from './merchant-view'

const noop = () => {}

const SWIGGY: MerchantDetails = {
  name: 'Swiggy',
  look: tokenLook(CATEGORIES.food),
  count: 84,
  total: 32450,
  setting: 'automatic',
  learned: CATEGORIES.food.label,
  otherNames: ['bundl technologies', 'swiggy instamart'],
}

const PAYTM: MerchantDetails = {
  name: 'Paytm',
  look: UNCATEGORIZED_LOOK,
  count: 37,
  total: 18720.5,
  setting: 'automatic',
  learned: null,
  otherNames: [],
}

const meta = {
  title: 'Organisms/MerchantView',
  component: MerchantView,
  args: {
    merchant: SWIGGY,
    categories: STORY_PICKER_CATEGORIES,
    failed: false,
    missing: false,
    onSetting: noop,
    onCreateCategory: async (name: string) => ({ ...STORY_PICKER_CATEGORIES[0], id: 99, name }),
    onRename: noop,
    onCombine: noop,
    onRemoveName: noop,
    onBack: noop,
    onRetry: noop,
  },
  parameters: { controls: { include: ['failed', 'missing'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='merchant-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof MerchantView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Change the props in the controls panel; tap a setting, Rename or a name's Remove. */
export const Playground: Story = {}

/** Automatic, with what Rose has learned, and two other names. */
export const Learned: Story = {}

/** Automatic, used for several things: Rose may ask. No other names. */
export const NotSure: Story = { args: { merchant: PAYTM } }

/** The user chose a category. */
export const Chosen: Story = {
  args: { merchant: { ...SWIGGY, look: tokenLook(CATEGORIES.grocery), setting: { categoryId: 2 } } },
}

/** The user wants to be asked. */
export const AlwaysAsk: Story = { args: { merchant: { ...PAYTM, setting: 'always-ask' } } }

/** No expenses: they were deleted, or it is what a combine cut short left. */
export const NoExpenses: Story = { args: { merchant: { ...PAYTM, name: 'Corner Dairy', count: 0, total: 0 } } }

/** Long names, a large total and a long category, on a phone 360 dp wide. */
export const LongNarrow: Story = {
  args: {
    merchant: {
      ...SWIGGY,
      look: tokenLook(CATEGORIES.travel),
      name: 'SUNRISE ORGANIC DAIRY AND FARM PRODUCTS PVT LTD INDIRANAGAR',
      count: 12345,
      total: 98765432.5,
      setting: { categoryId: 12 },
      otherNames: [
        'indianrailwaycateringandtourismcorporation@okhdfcbank',
        'sunrise organic dairy and farm products pvt',
      ],
    },
    categories: [
      ...STORY_PICKER_CATEGORIES,
      { id: 12, name: 'Weekend trips with the family', look: tokenLook(CATEGORIES.travel) },
    ],
  },
  decorators: [narrow],
}

/** Loading: an empty page, with no Rename. */
export const Loading: Story = { args: { merchant: undefined } }

/** It could not be loaded. */
export const Failed: Story = { args: { merchant: undefined, failed: true } }

/** It is gone: combined with another one meanwhile. */
export const Missing: Story = { args: { merchant: undefined, missing: true } }

const storyStyles = StyleSheet.create({
  frame: {
    height: 700,
    overflow: 'hidden',
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
