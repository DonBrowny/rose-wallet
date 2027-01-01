import { CREDIT, DERIVED, LONG, NO_KIND, NOW, ROSE_APPROVED, STOPPED } from '@/gallery/sample-formats'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { FormatDerivedView } from './format-derived-view'

const noop = () => {}

const meta = {
  title: 'Organisms/FormatDerivedView',
  component: FormatDerivedView,
  args: {
    format: DERIVED,
    examples: 3,
    now: NOW,
    onBack: noop,
    onRetry: noop,
    onRedo: noop,
    onStopUsing: noop,
    onBringBack: noop,
    onAskAgain: noop,
  },
  parameters: { controls: { include: ['examples'] } },
  // A fixed size: the room Storybook leaves can change between two screenshots.
  decorators: [
    (Story) => (
      <View
        testID='format-derived-frame'
        style={{ height: 700 }}
      >
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof FormatDerivedView>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** In use (18). */
export const InUse: Story = {}

/** Ignored: no Redo, and Bring back in place of Stop using. */
export const Ignored: Story = {
  args: {
    format: {
      ...CREDIT,
      name: 'credit',
      latest: [{ id: 1, sender: CREDIT.sender!, body: CREDIT.example!, date: new Date(2026, 7, 16, 10), amount: 9000 }],
    },
  },
}

/** One example was tagged, and the format cannot read its latest message. */
export const CannotRead: Story = {
  args: {
    examples: 1,
    format: {
      ...DERIVED,
      messages: 2,
      latest: [
        {
          ...DERIVED.latest[0],
          body: DERIVED.latest[0].body.replace('spent on', 'spent today on'),
          amount: undefined,
          merchant: undefined,
        },
        DERIVED.latest[1],
      ],
    },
  },
}

/** In use because the user added 3 expenses that it had read right: Ask me again in place of Stop using (#282). */
export const RoseApproved: Story = { args: { format: ROSE_APPROVED, examples: 0 } }

/** Its three newest messages are in words it can't read: the note names Redo (#283). */
export const StoppedReading: Story = { args: { format: STOPPED } }

/** None of its messages are on this phone. */
export const NoMessages: Story = {
  args: { format: { ...DERIVED, sender: undefined, messages: 0, from: undefined, to: undefined, latest: [] } },
}

/** It has messages, but their text could not be decrypted. */
export const CannotOpen: Story = {
  args: { format: { ...DERIVED, sender: undefined, latest: [] } },
}

/** 360 dp wide, with a long sender, merchant and web address, and large numbers. */
export const Narrow: Story = {
  args: { format: LONG },
  decorators: [
    (Story) => (
      <View style={{ flex: 1, width: 360 }}>
        <Story />
      </View>
    ),
  ],
}

/** No word of it says its kind: the title is who sends it. None of the tagged examples are kept. 360 dp wide. */
export const NoKind: Story = { ...Narrow, args: { format: NO_KIND, examples: 0 } }

/** The format loads. */
export const Loading: Story = { args: { format: undefined } }

/** The format could not be loaded, or is gone. */
export const Failed: Story = { args: { format: undefined, failed: true } }
