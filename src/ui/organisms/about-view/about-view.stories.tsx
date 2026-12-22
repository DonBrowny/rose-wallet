import type { Decorator, Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { AboutView } from './about-view'

const meta = {
  title: 'Organisms/AboutView',
  component: AboutView,
  args: { version: '1.3.0', onBack: () => {} },
  parameters: { controls: { include: ['version'] } },
  // A fixed height: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='about-frame'
        style={storyStyles.frame}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof AboutView>

export default meta

type Story = StoryObj<typeof meta>

/** A phone 360 dp wide. */
const narrow: Decorator = (Story) => (
  <View style={storyStyles.narrow}>
    <Story />
  </View>
)

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** About Rose Wallet (55). */
export const About: Story = {}

/** A long version name on a phone 360 dp wide. */
export const Narrow: Story = { args: { version: '12.10.3-beta.4 (40217)' }, decorators: [narrow] }

const storyStyles = StyleSheet.create({
  frame: {
    height: 700,
  },
  narrow: {
    flex: 1,
    width: 360,
  },
})
