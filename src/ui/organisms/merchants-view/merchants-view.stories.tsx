import { STORY_LONG_MERCHANTS, STORY_MERCHANTS } from '@/gallery/story-merchants'
import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MerchantsView } from './merchants-view'

const noop = () => {}

const meta = {
  title: 'Organisms/MerchantsView',
  component: MerchantsView,
  args: {
    title: 'Merchants',
    merchants: STORY_MERCHANTS,
    failed: false,
    onBack: noop,
    onOpen: noop,
    onRetry: noop,
  },
  parameters: { controls: { include: ['title', 'failed'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='merchants-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof MerchantsView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Change the props in the controls panel; type in the search. */
export const Playground: Story = {}

/** Every merchant, the one with the most expenses first. */
export const Full: Story = {}

/** A search that finds one by its name and one by another name of it, which the row then says. */
export const Found: Story = { args: { startQuery: 'in' } }

/** Nothing has what was typed in a name. */
export const NoMatch: Story = { args: { startQuery: 'Zepto' } }

/** Picking the merchant to combine Swiggy with: the one with a similar name first. */
export const Combine: Story = {
  args: { title: 'Combine Swiggy with', merchants: STORY_MERCHANTS.slice(1), similar: [STORY_MERCHANTS[5]] },
}

/** Long names and large counts, on a phone 360 dp wide. */
export const LongNarrow: Story = {
  args: {
    title: 'Combine SUNRISE ORGANIC DAIRY AND FARM PRODUCTS with',
    merchants: STORY_LONG_MERCHANTS,
    similar: [STORY_LONG_MERCHANTS[0]],
  },
  decorators: [narrow],
}

/** No expense has a merchant yet. */
export const Empty: Story = { args: { merchants: [] } }

/** The merchants are loading: an empty page. */
export const Loading: Story = { args: { merchants: undefined } }

/** The merchants could not be loaded. */
export const Failed: Story = { args: { merchants: undefined, failed: true } }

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
