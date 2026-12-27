import { APOLLO, LONG, NOW, SPENDS, UNKNOWN } from '@/gallery/sample-spends'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { SkippedSpendsView } from './skipped-spends-view'

const noop = () => {}

const meta = {
  title: 'Organisms/SkippedSpendsView',
  component: SkippedSpendsView,
  args: { spends: SPENDS, now: NOW, onBringBack: noop, onReview: noop, onRetry: noop, onBack: noop },
  parameters: { controls: { include: ['failed'] }, hideFullScreenButton: true },
  // A fixed size: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='skipped-spends-frame'
        style={{ height: 740 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof SkippedSpendsView>

export default meta

type Story = StoryObj<typeof meta>

export const List: Story = {}

/** 360 dp wide: a long merchant and category with an amount in crores, and a message that names no merchant. */
export const Narrow: Story = {
  args: { spends: [APOLLO, LONG, UNKNOWN] },
  decorators: [
    (Story) => (
      <View style={{ flex: 1, width: 360 }}>
        <Story />
      </View>
    ),
  ],
}

/** The last one was brought back. */
export const Empty: Story = { args: { spends: [] } }

export const Loading: Story = { args: { spends: undefined } }

export const Failed: Story = { args: { spends: undefined, failed: true } }
